import { useEffect, useState } from 'react'; import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, NavLink, Link, Navigate, useNavigate } from 'react-router-dom';
import axios from 'axios'; import './index.css';
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api' });
api.interceptors.request.use(c => { const t = localStorage.getItem('token'); if (t) c.headers.Authorization = `Bearer ${t}`; return c; });
api.interceptors.response.use(r => r, e => {
  if (e.response?.status === 401 && localStorage.getItem('token')) { localStorage.removeItem('token'); location.href = '/login'; }
  return Promise.reject(e);
});
const msg = e => e.response?.data?.message || 'Cannot reach the server';
const due = t => new Date(`${t.dueDate}T${t.dueTime || '23:59'}`);
const views = {
  '': ['Dashboard', () => true], all: ['All tasks', () => true],
  pending: ['Pending', t => t.status === 'Pending'], completed: ['Completed', t => t.status === 'Completed'],
  upcoming: ['Upcoming', t => t.status === 'Pending' && t.dueDate && due(t) >= new Date()],
  overdue: ['Overdue', t => t.status === 'Pending' && t.dueDate && due(t) < new Date()]
};
const Field = ({ label, ...p }) => <label className="block text-sm font-medium">{label}<input className="input mt-1" required {...p} /></label>;
const bind = (v, set, k) => ({ value: v[k] || '', onChange: e => set({ ...v, [k]: e.target.value }) });

function Auth({ register, onLogin }) {
  const [f, set] = useState({}), [error, setError] = useState(''), [busy, setBusy] = useState(false), go = useNavigate();
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError('');
    try { const { data } = await api.post(`/auth/${register ? 'register' : 'login'}`, f); localStorage.setItem('token', data.token); onLogin(data.user); go('/'); }
    catch (x) { setError(msg(x)); setBusy(false); }
  };
  return <form onSubmit={submit} className="card mx-auto mt-16 max-w-sm space-y-4">
    <h1 className="text-2xl font-bold text-blue-950">{register ? 'Create account' : 'Log in'}</h1>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {register && <Field label="Full name" {...bind(f, set, 'name')} />}
    <Field label="Email" type="email" {...bind(f, set, 'email')} />
    <Field label="Password" type="password" minLength={register ? 8 : undefined} {...bind(f, set, 'password')} />
    {register && <Field label="Confirm password" type="password" {...bind(f, set, 'confirmPassword')} />}
    <button className="btn w-full" disabled={busy}>{busy ? 'Please wait…' : register ? 'Register' : 'Log in'}</button>
    <Link className="block text-center text-sm text-blue-800 underline" to={register ? '/login' : '/register'}>{register ? 'I have an account' : 'Create an account'}</Link>
  </form>;
}

function Tasks({ view, notify }) {
  const [tasks, setTasks] = useState(null), [error, setError] = useState(''), [edit, setEdit] = useState(null);
  const [q, set] = useState({});
  const load = () => api.get('/tasks').then(r => { setTasks(r.data); setError(''); }).catch(e => setError(msg(e)));
  useEffect(() => { load(); }, []);
  const run = async (fn, done) => { try { await fn(); await load(); setEdit(null); notify(done); } catch (e) { notify(msg(e)); } };
  if (error) return <p role="alert">{error} <button className="underline" onClick={load}>Retry</button></p>;
  if (!tasks) return <p>Loading tasks…</p>;
  const list = tasks.filter(views[view][1])
    .filter(t => (t.title + t.description).toLowerCase().includes((q.text || '').toLowerCase()) && (!q.status || t.status === q.status) && (!q.priority || t.priority === q.priority));
  if (q.sort) list.sort((a, b) => !a.dueDate - !b.dueDate || (due(a) - due(b)) * (q.sort === 'asc' ? 1 : -1));
  const select = (k, label, opts) => <select aria-label={label} className="input sm:w-44" {...bind(q, set, k)}><option value="">{label}</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
  const same = a => a.map(x => [x, x]);
  return <div className="space-y-4">
    <div className="flex justify-between"><h1 className="text-2xl font-bold text-blue-950">{views[view][0]}</h1><button className="btn" onClick={() => setEdit({ priority: 'Medium' })}>New task</button></div>
    {!view && <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{['all', 'pending', 'completed', 'overdue', 'upcoming'].map(k =>
      <Link to={'/' + k} key={k} className="card"><p className="text-sm">{k === 'all' ? 'Total' : views[k][0]}</p><p className="text-3xl font-bold text-blue-900">{tasks.filter(views[k][1]).length}</p></Link>)}</div>}
    <div className="flex flex-col gap-2 sm:flex-row"><input aria-label="Search" placeholder="Search tasks" className="input" {...bind(q, set, 'text')} />
      {select('status', 'Any status', same(['Pending', 'Completed']))}{select('priority', 'Any priority', same(['Low', 'Medium', 'High']))}{select('sort', 'Newest first', [['asc', 'Due soonest'], ['desc', 'Due latest']])}</div>
    {!list.length && <p className="card text-center">No tasks here. Add a task or change the filters.</p>}
    <div className="grid gap-3 xl:grid-cols-2">{list.map(t => <article key={t._id} className={`card border-l-4 ${{ High: 'border-l-red-500', Medium: 'border-l-amber-500', Low: 'border-l-emerald-500' }[t.priority]}`}>
      <h2 className={`break-words font-semibold ${t.status === 'Completed' ? 'line-through' : ''}`}>{t.title}</h2>
      <p className="break-words text-sm">{t.description}</p>
      <p className="my-2 text-xs text-slate-500">{t.priority} priority, {t.status}. {t.dueDate ? `Due ${t.dueDate} ${t.dueTime}` : 'No due date'}. Created {new Date(t.createdAt).toLocaleDateString()}</p>
      <div className="flex gap-4 text-sm font-medium text-blue-800">
        <button onClick={() => run(() => api.patch(`/tasks/${t._id}/status`, { status: t.status === 'Pending' ? 'Completed' : 'Pending' }), 'Task updated')}>{t.status === 'Pending' ? 'Complete' : 'Reopen'}</button>
        <button onClick={() => setEdit(t)}>Edit</button>
        <button className="text-red-700" onClick={() => confirm(`Delete "${t.title}"?`) && run(() => api.delete(`/tasks/${t._id}`), 'Task deleted')}>Delete</button>
      </div></article>)}</div>
    {edit && <div className="fixed inset-0 z-10 overflow-auto bg-slate-900/50 p-4">
      <form className="card mx-auto max-w-md space-y-3" onSubmit={e => { e.preventDefault(); run(() => edit._id ? api.put(`/tasks/${edit._id}`, edit) : api.post('/tasks', edit), 'Task saved'); }}>
        <h2 className="text-lg font-bold">{edit._id ? 'Edit task' : 'New task'}</h2>
        <Field label="Title" maxLength={120} autoFocus {...bind(edit, setEdit, 'title')} />
        <textarea aria-label="Description" placeholder="Description" maxLength={1000} className="input" {...bind(edit, setEdit, 'description')} />
        <select aria-label="Priority" className="input" {...bind(edit, setEdit, 'priority')}>{['Low', 'Medium', 'High'].map(p => <option key={p}>{p}</option>)}</select>
        <Field label="Due date" type="date" required={false} {...bind(edit, setEdit, 'dueDate')} />
        <Field label="Due time" type="time" required={false} {...bind(edit, setEdit, 'dueTime')} />
        <button className="btn">Save task</button> <button type="button" className="px-4" onClick={() => setEdit(null)}>Cancel</button>
      </form></div>}
  </div>;
}

function Profile({ user, setUser, notify }) {
  const [f, set] = useState(user), [p, setP] = useState({});
  const send = (url, body, done, after) => async e => { e.preventDefault(); try { const r = await api.put(url, body); after(r.data); notify(done); } catch (x) { notify(msg(x)); } };
  return <div className="max-w-md space-y-4"><h1 className="text-2xl font-bold text-blue-950">Profile settings</h1>
    <form className="card space-y-3" onSubmit={send('/users/profile', f, 'Profile saved', setUser)}>
      <Field label="Full name" {...bind(f, set, 'name')} /><Field label="Email" type="email" {...bind(f, set, 'email')} /><button className="btn">Save profile</button></form>
    <form className="card space-y-3" onSubmit={send('/users/change-password', p, 'Password changed', () => setP({}))}>
      <Field label="Current password" type="password" {...bind(p, setP, 'currentPassword')} /><Field label="New password" type="password" minLength={8} {...bind(p, setP, 'newPassword')} /><button className="btn">Change password</button></form>
  </div>;
}

function App() {
  const [user, setUser] = useState(null), [loading, setLoading] = useState(!!localStorage.getItem('token')), [note, setNote] = useState('');
  useEffect(() => { if (loading) api.get('/auth/me').then(r => setUser(r.data)).catch(() => {}).finally(() => setLoading(false)); }, []);
  useEffect(() => { if (note) { const t = setTimeout(() => setNote(''), 3000); return () => clearTimeout(t); } }, [note]);
  if (loading) return <p className="p-8">Loading…</p>;
  if (!user) return <Routes><Route path="/login" element={<Auth key="l" onLogin={setUser} />} /><Route path="/register" element={<Auth key="r" register onLogin={setUser} />} /><Route path="*" element={<Navigate to="/login" />} /></Routes>;
  const link = ({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-2 ${isActive ? 'bg-white text-blue-950' : ''}`;
  return <div className="min-h-screen md:flex">
    <nav className="flex gap-1 overflow-x-auto bg-blue-950 p-3 text-white md:w-56 md:flex-col">
      {Object.entries(views).map(([k, [label]]) => <NavLink key={k} end to={'/' + k} className={link}>{label}</NavLink>)}
      <NavLink to="/profile" className={link}>Profile</NavLink>
      <button className="px-3 py-2 text-left" onClick={() => { localStorage.removeItem('token'); setUser(null); }}>Log out</button>
    </nav>
    <main className="flex-1 p-4 md:p-8"><Routes>
      {Object.keys(views).map(k => <Route key={k} path={'/' + k} element={<Tasks key={k} view={k} notify={setNote} />} />)}
      <Route path="/profile" element={<Profile user={user} setUser={setUser} notify={setNote} />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes></main>
    {note && <p role="status" className="fixed bottom-4 right-4 z-20 rounded-lg bg-slate-900 px-4 py-2 text-white">{note}</p>}
  </div>;
}
createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>);
