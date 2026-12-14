package main

import (
 "context"
 "encoding/binary"
 "encoding/json"
 "errors"
 "io"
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

func summarize(data []byte) response {
 var s vpnStatus
 if json.Unmarshal(data,&s)!=nil || s.BackendState=="" {
  return response{State:"unknown",Error:"Invalid VPN status"}
 }
 switch s.BackendState {
 case "Running":
  if s.Self==nil || len(s.TailscaleIPs)==0 {return response{State:"unknown",Error:"VPN interface not confirmed"}}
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
  if p.Active && p.CurAddr!="" {out.ActiveDirect++} else {out.UnknownPath++}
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
  data,err:=exec.CommandContext(ctx,path,"status","--json").Output()
  cancel()
  if err!=nil {return response{State:"unknown",Error:"VPN service unavailable"}}
  if len(data)>8*1024*1024 {return response{State:"unknown",Error:"VPN status too large"}}
  return summarize(data)
 }
 return response{State:"unknown",Error:"Tailscale client not installed"}
}

func serve(r io.Reader,w io.Writer,readStatus func() response) error {
 var n uint32
 if err:=binary.Read(r,binary.NativeEndian,&n);err!=nil {return err}
 if n==0 || n>4096 {return errors.New("invalid request size")}
 body:=make([]byte,int(n))
 if _,err:=io.ReadFull(r,body);err!=nil {return err}
 var req map[string]json.RawMessage
 var op string
 out:=response{State:"unknown",Error:"Unsupported request"}
 if json.Unmarshal(body,&req)==nil && len(req)==1 && json.Unmarshal(req["op"],&op)==nil && op=="status" {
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
