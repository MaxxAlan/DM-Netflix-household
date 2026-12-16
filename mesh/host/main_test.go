package main

import (
 "bytes"
 "encoding/binary"
 "encoding/json"
 "io"
 "testing"
)

func TestSummary(t *testing.T) {
 data:=[]byte(`{"BackendState":"Running","TailscaleIPs":["100.64.0.1"],"Self":{},"Peer":{"a":{"Online":true,"Active":true,"CurAddr":"192.0.2.1:1"},"b":{"Online":true,"Active":true},"c":{"Online":true},"d":{},"e":null}}`)
 got:=summarize(data)
 if !got.OK || got.Peers!=4 || got.Online!=3 || got.ActiveDirect!=1 || got.UnknownPath!=2 {t.Fatalf("unexpected summary: %+v",got)}
}
func TestMissingInterface(t *testing.T) {
 if summarize([]byte(`{"BackendState":"Running"}`)).OK {t.Fatal("accepted missing interface")}
}
func TestStopped(t *testing.T) {
 got:=summarize([]byte(`{"BackendState":"Stopped"}`))
 if !got.OK || got.State!="Stopped" {t.Fatal(got)}
}
func TestProtocol(t *testing.T) {
 for _,tc:=range []struct{payload string;allowed bool}{
  {`{"op":"status"}`,true},
  {`{"op":"exec"}`,false},
  {`{"op":"status","args":["up"]}`,false},
 }{
  var in,out bytes.Buffer
  binary.Write(&in,binary.NativeEndian,uint32(len(tc.payload)))
  in.WriteString(tc.payload)
  called:=false
  err:=serve(&in,&out,func()response{called=true;return response{OK:true,State:"Stopped"}})
  if err!=nil || called!=tc.allowed {t.Fatalf("request %q: %v, called=%v",tc.payload,err,called)}
  var n uint32
  if err=binary.Read(&out,binary.NativeEndian,&n);err!=nil || int(n)!=out.Len(){t.Fatal("bad frame")}
  var res response
  if json.Unmarshal(out.Bytes(),&res)!=nil || res.OK!=tc.allowed {t.Fatal("bad response")}
 }
}
func TestOversize(t *testing.T){
 var in,out bytes.Buffer
 binary.Write(&in,binary.NativeEndian,uint32(4097))
 if serve(&in,&out,func()response{t.Fatal("unexpected call");return response{}})==nil {t.Fatal("accepted oversized frame")}
}

func TestInvalidAddress(t *testing.T){
 for _,addr:=range []string{"", "invalid", "0.0.0.0", "::"} {
  data,_:=json.Marshal(map[string]any{"BackendState":"Running","TailscaleIPs":[]string{addr},"Self":map[string]any{}})
  if summarize(data).OK {t.Fatalf("accepted address %q",addr)}
 }
}
func TestInvalidEndpoint(t *testing.T){
 data:=[]byte(`{"BackendState":"Running","TailscaleIPs":["100.64.0.1"],"Self":{},"Peer":{"a":{"Online":true,"Active":true,"CurAddr":"garbage"},"b":{"Online":true,"Active":true,"CurAddr":"[2001:db8::1]:1234"}}}`)
 got:=summarize(data)
 if got.ActiveDirect!=1 || got.UnknownPath!=1 {t.Fatal(got)}
}
func TestOutputBound(t *testing.T){
 var out boundedOutput
 if _,err:=out.Write(make([]byte,maxStatusBytes));err!=nil {t.Fatal(err)}
 if n,err:=out.Write([]byte{1});err==nil || n!=0 || out.Len()!=maxStatusBytes {t.Fatal("output cap not enforced")}
}
func TestCopyOutputBound(t *testing.T){
 var out boundedOutput
 src:=bytes.NewReader(make([]byte,maxStatusBytes+1))
 if _,err:=io.Copy(&out,src);err==nil || out.Len()>maxStatusBytes {t.Fatal("copy bypassed output cap")}
}
func TestTruncatedFrame(t *testing.T){
 var in,out bytes.Buffer
 binary.Write(&in,binary.NativeEndian,uint32(12))
 in.WriteString("{}")
 if serve(&in,&out,func()response{t.Fatal("unexpected call");return response{}})==nil {t.Fatal("accepted truncated frame")}
}
func TestMalformedStatus(t *testing.T){
 for _,data:=range []string{"", "{", "null", `{"BackendState":"Unexpected"}`} {
  if summarize([]byte(data)).OK {t.Fatalf("accepted %q",data)}
 }
}

func TestStrictStatusRequest(t *testing.T){
 for _,tc:=range []struct{payload string;allowed bool}{
  {` { "op" : "status" } `,true},
  {`{"op":"exec","op":"status"}`,false},
  {`{"op":"status","op":"status"}`,false},
  {`{"op":"status","extra":null}`,false},
  {`{"op":"status"}{}`,false},
  {`{"op":"status"}garbage`,false},
  {`{"op":["status"]}`,false},
  {`{"OP":"status"}`,false},
  {`{"op":"status"`,false},
  {`null`,false},
 }{
  var in,out bytes.Buffer
  binary.Write(&in,binary.NativeEndian,uint32(len(tc.payload)))
  in.WriteString(tc.payload)
  called:=false
  err:=serve(&in,&out,func()response{called=true;return response{OK:true,State:"Stopped"}})
  if err!=nil || called!=tc.allowed {t.Fatalf("request %q: %v, called=%v",tc.payload,err,called)}
 }
}

func TestResponseDoesNotExposePeerMetadata(t *testing.T){
 data:=[]byte(`{"BackendState":"Running","TailscaleIPs":["100.64.0.1"],"Self":{"HostName":"private-device"},"Peer":{"private-key":{"Online":true,"Active":true,"CurAddr":"192.0.2.1:1234","DNSName":"private.example"}}}`)
 out,err:=json.Marshal(summarize(data))
 if err!=nil {t.Fatal(err)}
 var fields map[string]json.RawMessage
 if json.Unmarshal(out,&fields)!=nil || len(fields)!=6 {t.Fatalf("unexpected fields: %s",out)}
 for _,key:=range []string{"ok","state","peers","online","activeDirect","unknownPath"} {
  if _,exists:=fields[key];!exists {t.Fatalf("missing %s",key)}
 }
 for _,secret:=range []string{"private-device","private-key","192.0.2.1","private.example","100.64.0.1"} {
  if bytes.Contains(out,[]byte(secret)) {t.Fatalf("metadata leaked: %s",secret)}
 }
}

func TestNonRoutableStatusAddresses(t *testing.T){
 for _,addr:=range []string{"127.0.0.1", "::1", "169.254.1.1", "fe80::1", "224.0.0.1", "ff02::1", "255.255.255.255"} {
  if validAddress([]string{addr}) {t.Fatalf("accepted unsuitable VPN address %q",addr)}
 }
 for _,addr:=range []string{"100.64.0.1", "fd7a:115c:a1e0::1", "192.168.1.10"} {
  if !validAddress([]string{addr}) {t.Fatalf("rejected unicast address %q",addr)}
 }
}
func TestNonRoutableDirectEndpoints(t *testing.T){
 for _,addr:=range []string{"127.0.0.1:1234", "[::1]:1234", "169.254.1.1:1234", "[ff02::1]:1234", "0.0.0.0:1234"} {
  if validEndpoint(addr) {t.Fatalf("accepted unsuitable direct endpoint %q",addr)}
 }
 for _,addr:=range []string{"192.168.1.2:1234", "[2001:db8::1]:1234"} {
  if !validEndpoint(addr) {t.Fatalf("rejected unicast endpoint %q",addr)}
 }
}
