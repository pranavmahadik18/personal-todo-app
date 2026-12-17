// Run while the server is running: npm test
import assert from 'node:assert/strict';
const call = async (method, path, body, token) => {
  const r = await fetch('http://localhost:5000/api' + path, { method, body: body && JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) } });
  return { s: r.status, d: r.status === 204 ? null : await r.json() };
};
const make = async n => {
  const email = `${n}${Date.now()}@test.com`, password = 'password123';
  const r = await call('POST', '/auth/register', { name: n, email, password, confirmPassword: password });
  assert.equal(r.s, 201);
  assert.equal((await call('POST', '/auth/login', { email, password })).s, 200);
  assert.equal((await call('POST', '/auth/login', { email, password: 'wrong' })).s, 401);
  return r.d.token;
};
const a = await make('a'), b = await make('b');
const { d: t } = await call('POST', '/tasks', { title: 'A only' }, a);
const p = `/tasks/${t._id}`;
for (const [m, path, body] of [['GET', p], ['PUT', p, { title: 'x' }], ['PATCH', p + '/status', { status: 'Completed' }], ['DELETE', p]])
  assert.equal((await call(m, path, body, b)).s, 404, `B ${m}`);
assert.equal((await call('GET', '/tasks', null, b)).d.length, 0);
assert.equal((await call('GET', '/tasks')).s, 401);
assert.equal((await call('PUT', p, { title: 'edited' }, a)).d.title, 'edited');
for (const status of ['Completed', 'Pending']) assert.equal((await call('PATCH', p + '/status', { status }, a)).d.status, status);
assert.equal((await call('DELETE', p, null, a)).s, 204);
console.log('All API and privacy tests passed');
