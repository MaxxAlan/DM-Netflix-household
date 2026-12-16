package main

import (
 "bytes"
 "context"
 "encoding/binary"
 "encoding/json"
 "errors"
 "io"
 "net/netip"
 "os"
 "os/exec"
 "path/filepath"
 "runtime"
 "time"
)

type peer struct {
 Online bool
 Active bool
 CurAddr string
}
type vpnStatus struct {
 BackendState string
 TailscaleIPs []string
 Self *peer
 Peer map[string]*peer
}
type response struct {
 OK bool `json:"ok"`
 State string `json:"state"`
 Peers int `json:"peers"`
 Online int `json:"online"`
 ActiveDirect int `json:"activeDirect"`
 UnknownPath int `json:"unknownPath"`
 Error string `json:"error,omitempty"`
}

const maxStatusBytes = 8 * 1024 * 1024

type boundedOutput struct {
 buffer bytes.Buffer
}

func (b *boundedOutput) Len() int {return b.buffer.Len()}
func (b *boundedOutput) Bytes() []byte {return b.buffer.Bytes()}

func (b *boundedOutput) Write(p []byte) (int,error) {
 if len(p)>maxStatusBytes-b.Len() {return 0,errors.New("VPN status exceeds output limit")}
 return b.buffer.Write(p)
}

func validAddress(values []string) bool {
 for _,value:=range values {
  addr,err:=netip.ParseAddr(value)
  if err==nil && addr.IsValid() && addr.IsGlobalUnicast() {return true}
 }
 return false
}

func validEndpoint(value string) bool {
 endpoint,err:=netip.ParseAddrPort(value)
 return err==nil && endpoint.Port()!=0 && endpoint.Addr().IsGlobalUnicast()
}

func summarize(data []byte) response {
 var s vpnStatus
 if json.Unmarshal(data,&s)!=nil || s.BackendState=="" {
  return response{State:"unknown",Error:"Invalid VPN status"}
 }
 switch s.BackendState {
 case "Running":
  if s.Self==nil || !validAddress(s.TailscaleIPs) {return response{State:"unknown",Error:"VPN address not confirmed"}}
 case "Stopped","NeedsLogin","NeedsMachineAuth","Starting","NoState":
  return response{OK:true,State:s.BackendState}
 default:
  return response{State:"unknown",Error:"Unrecognized backend state"}
 }
 out:=response{OK:true,State:s.BackendState}
 for _,p:=range s.Peer {
  if p==nil {continue}
  out.Peers++
  if !p.Online {continue}
  out.Online++
  if p.Active && validEndpoint(p.CurAddr) {out.ActiveDirect++} else {out.UnknownPath++}
 }
 return out
}

func status() response {
 var paths []string
 switch runtime.GOOS {
 case "windows":
  root:=os.Getenv("ProgramFiles")
  if root!="" {paths=[]string{filepath.Join(root,"Tailscale","tailscale.exe")}}
 case "linux":
  paths=[]string{"/usr/bin/tailscale","/usr/local/bin/tailscale"}
 default:
  return response{State:"unknown",Error:"Unsupported operating system"}
 }
 for _,path:=range paths {
  if !filepath.IsAbs(path) {continue}
  info,err:=os.Stat(path)
  if err!=nil || !info.Mode().IsRegular() {continue}
  ctx,cancel:=context.WithTimeout(context.Background(),5*time.Second)
  var output boundedOutput
  cmd:=exec.CommandContext(ctx,path,"status","--json")
  cmd.Stdout=&output
  cmd.WaitDelay=time.Second
  err=cmd.Run()
  cancel()
  if err!=nil {return response{State:"unknown",Error:"VPN service unavailable or invalid output"}}
  return summarize(output.Bytes())
 }
 return response{State:"unknown",Error:"Tailscale client not installed"}
}

// Accept exactly one JSON object member; duplicate keys and trailing values fail closed.
func isStatusRequest(body []byte) bool {
 decoder:=json.NewDecoder(bytes.NewReader(body))
 for _,want:=range []json.Token{json.Delim('{'),"op","status",json.Delim('}')} {
  got,err:=decoder.Token()
  if err!=nil || got!=want {return false}
 }
 _,err:=decoder.Token()
 return err==io.EOF
}

func serve(r io.Reader,w io.Writer,readStatus func() response) error {
 var n uint32
 if err:=binary.Read(r,binary.NativeEndian,&n);err!=nil {return err}
 if n==0 || n>4096 {return errors.New("invalid request size")}
 body:=make([]byte,int(n))
 if _,err:=io.ReadFull(r,body);err!=nil {return err}
 out:=response{State:"unknown",Error:"Unsupported request"}
 if isStatusRequest(body) {
  out=readStatus()
 }
 data,err:=json.Marshal(out)
 if err!=nil {return err}
 if err=binary.Write(w,binary.NativeEndian,uint32(len(data)));err!=nil {return err}
 _,err=w.Write(data)
 return err
}

func main() {
 if err:=serve(os.Stdin,os.Stdout,status);err!=nil {os.Exit(1)}
}
