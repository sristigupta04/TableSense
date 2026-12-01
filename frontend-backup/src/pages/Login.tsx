import { FormEvent, useState } from "react";
import { useAuth } from "../auth";

export default function Login() {
  const { login } = useAuth();
  const [u, setU] = useState("manager");
  const [p, setP] = useState("");
  const [err, setErr] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try { await login(u, p); } catch (er) { setErr((er as Error).message); }
  };

  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <h1>TableSense</h1>
        <p className="muted">Sign in to continue</p>
        <label><span>Username</span><input value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" /></label>
        <label><span>Password</span><input type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" /></label>
        <button className="btn" type="submit">Sign in</button>
        {err && <p className="red" role="alert">{err}</p>}
      </form>
    </div>
  );
}
