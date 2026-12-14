import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatStatus, requestStatus } from '../extension/status.mjs';

const running = {ok:true,state:'Running',peers:3,online:2,activeDirect:1,unknownPath:1};
const stopped = {ok:true,state:'Stopped',peers:0,online:0,activeDirect:0,unknownPath:0};
test('running is not a verified tunnel', () => assert.match(formatStatus(running), /chưa xác minh tunnel/));
test('stopped and login states remain inactive', () => {
  for (const state of ['Stopped','NeedsLogin','NeedsMachineAuth','Starting','NoState']) assert.match(formatStatus({...stopped,state}), /chưa hoạt động/);
});
test('missing or malformed responses fail closed', () => {
  for (const value of [undefined,null,{}, {ok:false,error:'<script>'},{...running,peers:'3'},{...running,online:-1},{...running,activeDirect:1.5},{...running,state:'Other'}]) assert.equal(formatStatus(value),'Không xác nhận được VPN.');
});
test('inconsistent counts fail closed', () => {
  for (const value of [{...running,online:4},{...running,unknownPath:0},{...running,state:'Stopped'}]) assert.equal(formatStatus(value),'Không xác nhận được VPN.');
});
test('only a status request is sent', async () => {
  assert.match(await requestStatus((host,message) => {assert.equal(host,'com.dm.private_mesh');assert.deepEqual(message,{op:'status'});return running;}), /Backend: Running/);
});
test('native host rejection fails closed', async () => assert.match(await requestStatus(() => Promise.reject(new Error('missing'))), /Không kết nối/));
test('timeout fails closed', async () => assert.match(await requestStatus(() => new Promise(() => {}), 5), /hết thời gian/));

test('no registered peers is distinct from offline peers', () => {
  assert.match(formatStatus({...running,peers:0,online:0,activeDirect:0,unknownPath:0}), /Chưa có peer được báo cáo/);
  const offline = formatStatus({...running,online:0,activeDirect:0,unknownPath:0});
  assert.match(offline, /Không có peer online/);
  assert.match(offline, /Offline: 3/);
});
test('reported direct and unknown paths remain unverified', () => {
  const unknown = formatStatus({...running,activeDirect:0,unknownPath:2});
  assert.match(unknown, /chưa xác định đường truyền trực tiếp/);
  assert.match(unknown, /chưa xác minh tunnel/);
  assert.match(formatStatus(running), /Có đường truyền trực tiếp do backend báo cáo/);
  assert.match(formatStatus(running), /Offline: 1/);
});
