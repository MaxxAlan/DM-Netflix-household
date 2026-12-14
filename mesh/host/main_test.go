package main

import (
 "bytes"
 "encoding/binary"
 "encoding/json"
 "testing"
)

func TestSummary(t *testing.T) {
 data:=[]byte(`{"BackendState":"Running","TailscaleIPs":["100.64.0.1"],"Self":{},"Peer":{"a":{"Online":true,"Active":true,"CurAddr":"127.0.0.1:1"},"b":{"Online":true,"Active":true},"c":{"Online":true},"d":{},"e":null}}`)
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
