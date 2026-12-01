import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { api } from "../../api";
import { useAuth } from "../../hooks/useAuth";
import { getDefaultRoute } from "../../config/navigation";

interface ProfileData {
  username: string;
  role: "manager" | "waiter";
  full_name: string;
  email: string;
  phone: string;
}
interface Activity {
  id: number;
  action: string;
  device: string;
  created_at: string;
}
interface Session {
  id: string;
  device: string;
  created_at: string;
  expires_at: string;
  current: boolean;
}
interface Invitation { invite_code: string; expires_at: string }

const panel = "min-w-0 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6";
const input = "!m-0 !h-11 !w-full !rounded-xl !border !border-solid !border-neutral-200 !bg-white !px-3 text-sm !text-neutral-900 outline-none focus:!border-orange-500";
const button = "!m-0 !rounded-xl !border-0 !bg-orange-500 !px-4 !py-3 text-sm font-semibold !text-white !shadow-none hover:!bg-orange-600 disabled:opacity-50";
const secondary = "!m-0 !rounded-xl !border !border-solid !border-neutral-200 !bg-white !px-4 !py-2.5 text-sm !text-neutral-700 !shadow-none disabled:opacity-50";
const titles: Record<string, string> = {
  LOGIN_SUCCESS: "Signed in", LOGIN_FAILED: "Failed sign-in attempt", LOGOUT: "Signed out",
  PROFILE_UPDATED: "Profile updated", ACCOUNT_CREATED: "Account created",
  PASSWORD_CHANGED: "Password changed", SESSION_REVOKED: "Session revoked",
  ALL_SESSIONS_REVOKED: "All sessions revoked", INVITATION_CREATED: "Staff invitation created",
};
const date = (value: string) => new Date(value).toLocaleString("en-IN");
const message = (err: unknown) => err instanceof Error ? err.message : "Request failed";

export default function Profile() {
  const { user, authEnabled, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const tab = location.pathname === "/account/security" ? "security" :
    location.pathname === "/account/activity" ? "activity" : "profile";
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [draft, setDraft] = useState<ProfileData | null>(null);
  const [activity, setActivity] = useState<Activity[] | null>(null);
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0);
  const lock = useRef(false);
  const accountName = user?.username;

  useEffect(() => {
    if (!authEnabled || !accountName) { setLoading(false); return; }
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    let active = true;
    setLoading(true); setError("");
    async function load() {
      try {
        if (tab === "profile") {
          const value = await api<ProfileData>("/api/profile", { signal: controller.signal });
          if (active) { setProfile(value); setDraft(value); }
        } else if (tab === "activity") {
          const value = await api<Activity[]>("/api/account/activity", { signal: controller.signal });
          if (active) setActivity(value);
        } else {
          const value = await api<Session[]>("/api/account/sessions", { signal: controller.signal });
          if (active) setSessions(value);
        }
      } catch (err) { if (active) setError(message(err)); }
      finally { window.clearTimeout(timeout); if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; controller.abort(); window.clearTimeout(timeout); };
  }, [authEnabled, accountName, tab, version]);

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setSaving(true); setError(""); setNotice("");
    try { await action(); }
    catch (err) { setError(message(err)); }
    finally { lock.current = false; setSaving(false); }
  }
  async function signOut() {
    await logout();
    navigate("/login", { replace: true });
  }
  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    void run(async () => {
      const { full_name, email, phone } = draft;
      const result = await api<ProfileData>("/api/profile", { method: "PUT", body: { full_name, email, phone } });
      setProfile(result); setDraft(result); setNotice("Profile saved.");
    });
  }
  function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword !== confirmation || newPassword.length < 8 || newPassword.length > 128) {
      setError("Choose a password of 8–128 characters and confirm it."); return;
    }
    void run(async () => {
      const result = await api<{ok: boolean}>("/api/account/password", {
        method: "POST", body: { current_password: currentPassword, new_password: newPassword },
      });
      if (!result.ok) throw new Error("Password change not confirmed");
      setCurrentPassword(""); setNewPassword(""); setConfirmation("");
      await signOut();
    });
  }
  function revoke(id?: string) {
    if (!window.confirm(id ? "Sign out this session?" : "Sign out all sessions, including this one?")) return;
    void run(async () => {
      const path = id ? `/api/account/sessions/${encodeURIComponent(id)}` : "/api/account/sessions/revoke-all";
      const result = await api<{ok: boolean}>(path, { method: id ? "DELETE" : "POST" });
      if (!result.ok) throw new Error("Session revocation not confirmed");
      if (!id) await signOut();
      else { setVersion(v => v + 1); setNotice("Session revoked."); }
    });
  }
  const dirty = !!draft && !!profile && ["full_name", "email", "phone"].some(key =>
    draft[key as keyof ProfileData] !== profile[key as keyof ProfileData]);
  const locked = saving || loading;
  if (!user) return null;

  return (
    <main className="!m-0 w-full min-w-0 !max-w-none space-y-5 !p-0">
      <header>
        <p className="!m-0 text-xs font-semibold uppercase tracking-wider text-orange-600">Account workspace</p>
        <h1 className="!mb-0 !mt-2 text-3xl font-bold">{tab === "profile" ? "My Profile" : tab === "activity" ? "Account Activity" : "Security"}</h1>
        <p className="!mb-0 !mt-2 text-sm text-neutral-500">Manage your TableSense account.</p>
      </header>
      <div className="flex flex-wrap gap-2 rounded-xl border border-neutral-200 bg-white p-2">
        {[["/profile", "My Profile"], ["/account/activity", "Account Activity"], ["/account/security", "Security"]].map(([path, label]) => (
          <NavLink key={path} to={path} end className={({isActive}) => `rounded-lg px-4 py-2.5 text-sm font-medium !no-underline ${isActive ? "!bg-orange-50 !text-orange-600" : "!text-neutral-600 hover:bg-neutral-100"}`}>{label}</NavLink>
        ))}
      </div>
      <section className={panel}>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-orange-100 text-2xl font-bold uppercase text-orange-700">{user.username.charAt(0)}</div>
          <div className="min-w-0 flex-1"><h2 className="!m-0 break-words text-xl font-bold">{profile?.full_name || user.username}</h2>
            <p className="!mb-0 !mt-1 text-sm capitalize text-neutral-500">Restaurant {user.role}</p></div>
          <Link to={getDefaultRoute(user.role)} className="text-sm font-semibold !text-orange-600">Dashboard</Link>
        </div>
      </section>
      {!authEnabled ? <div className={panel}><h2 className="!m-0 text-lg font-semibold">Development mode</h2><p className="text-sm text-neutral-500">Enable backend authentication to edit a real account. The development profile is not a registered account.</p></div> : <>
        {error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {notice && <div role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-700">{notice}</div>}
        <div className="flex justify-end"><button type="button" disabled={locked} onClick={() => setVersion(v => v + 1)} className={secondary}>{loading ? "Loading..." : "Refresh"}</button></div>
        {tab === "profile" && <section className={panel}>
          <h2 className="!m-0 text-lg font-semibold">Personal information</h2>
          {draft ? <form onSubmit={saveProfile} className="!m-0 !mt-5 !w-full !max-w-none space-y-4 !border-0 !bg-transparent !p-0 !shadow-none">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {([ ["full_name", "Full name", "text", 100], ["email", "Contact email", "email", 254], ["phone", "Phone", "tel", 25] ] as const).map(([key, label, type, max]) => (
                <label key={key} className="!m-0 !flex flex-col gap-2 text-sm font-medium">{label}<input type={type} maxLength={max} value={draft[key]} disabled={locked} onChange={e => setDraft(old => old ? {...old, [key]: e.target.value} : null)} className={input}/></label>
              ))}
              <label className="!m-0 !flex flex-col gap-2 text-sm font-medium">Username (read-only)<input readOnly value={draft.username} className={`${input} !bg-neutral-50`}/></label>
            </div>
            <p className="text-xs text-neutral-500">Contact email is unverified and does not change your sign-in username.</p>
            <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={locked || !dirty} onClick={() => setDraft(profile)} className={secondary}>Discard</button><button disabled={locked || !dirty} className={button}>Save profile</button></div>
          </form> : <p className="text-sm text-neutral-500">{loading ? "Loading profile..." : "Profile unavailable"}</p>}
        </section>}
        {tab === "activity" && <section className={panel}><h2 className="!m-0 text-lg font-semibold">Recent activity</h2>
          <p className="text-xs text-neutral-500">Latest 100 recorded account events.</p>
          {activity === null ? <p className="text-sm text-neutral-500">{loading ? "Loading..." : "Activity unavailable"}</p> : activity.length === 0 ? <p className="text-sm text-neutral-500">No recorded events yet.</p> : <div className="divide-y divide-neutral-100">{activity.map(row => <article key={row.id} className="py-4"><p className="!m-0 font-semibold">{titles[row.action] || row.action}</p><p className="!mb-0 !mt-1 break-words text-xs text-neutral-500">{row.device || "Unknown browser"}</p><p className="!mb-0 !mt-1 text-xs text-neutral-400">{date(row.created_at)}</p></article>)}</div>}
        </section>}
        {tab === "security" && <>
          <section className={panel}><h2 className="!m-0 text-lg font-semibold">Change password</h2><p className="text-xs text-neutral-500">Changing your password revokes every session.</p>
            <form onSubmit={changePassword} className="!m-0 !mt-4 !w-full !max-w-none space-y-4 !border-0 !bg-transparent !p-0 !shadow-none">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <label className="!m-0 !flex flex-col gap-2 text-sm">Current password<input type="password" autoComplete="current-password" required disabled={saving} value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} className={input}/></label>
                <label className="!m-0 !flex flex-col gap-2 text-sm">New password<input type="password" autoComplete="new-password" required minLength={8} maxLength={128} disabled={saving} value={newPassword} onChange={e => setNewPassword(e.target.value)} className={input}/></label>
                <label className="!m-0 !flex flex-col gap-2 text-sm">Confirm password<input type="password" autoComplete="new-password" required disabled={saving} value={confirmation} onChange={e => setConfirmation(e.target.value)} className={input}/></label>
              </div><button disabled={saving} className={button}>Update password</button>
            </form>
          </section>
          <section className={panel}><h2 className="!m-0 text-lg font-semibold">Active sessions</h2><p className="text-xs text-neutral-500">Signed-in browser sessions that have not expired or been revoked.</p>
            {sessions === null ? <p className="text-sm text-neutral-500">{loading ? "Loading..." : "Sessions unavailable"}</p> : sessions.length === 0 ? <p className="text-sm text-neutral-500">No active sessions.</p> : <div className="divide-y divide-neutral-100">{sessions.map(row => <article key={row.id} className="flex flex-wrap items-center gap-3 py-4"><div className="min-w-0 flex-1"><p className="!m-0 font-semibold">{row.current ? "Current session" : "Browser session"}</p><p className="!mb-0 !mt-1 break-words text-xs text-neutral-500">{row.device || "Unknown browser"}</p><p className="!mb-0 !mt-1 text-xs text-neutral-400">Signed in {date(row.created_at)} · Expires {date(row.expires_at)}</p></div>{!row.current && <button type="button" disabled={locked} onClick={() => revoke(row.id)} className={secondary}>Revoke</button>}</article>)}</div>}
            <button type="button" disabled={saving} onClick={() => revoke()} className="!m-0 !mt-4 !rounded-xl !border !border-solid !border-red-200 !bg-red-50 !px-4 !py-3 text-sm font-semibold !text-red-700 !shadow-none">Sign out everywhere</button>
          </section>
          {user.role === "manager" && <section className={panel}><h2 className="!m-0 text-lg font-semibold">Invite restaurant staff</h2><p className="text-sm text-neutral-500">Generate a single-use waiter registration code valid for 24 hours.</p>
            <button type="button" disabled={saving} className={button} onClick={() => void run(async () => { const result = await api<Invitation>("/api/invitations", { method: "POST" }); setInvitation(result); setNotice("Invitation created."); })}>Generate invitation</button>
            {invitation && <div className="mt-4 space-y-3 rounded-xl bg-neutral-50 p-4"><code className="block break-all text-sm">{invitation.invite_code}</code><p className="!m-0 text-xs text-neutral-500">Expires {date(invitation.expires_at)}. Share privately with the intended waiter.</p><button type="button" className={secondary} onClick={() => void run(async () => { await navigator.clipboard.writeText(invitation.invite_code); setNotice("Invitation copied."); })}>Copy code</button></div>}
            <Link to="/team" className="mt-4 block text-sm font-medium !text-orange-600">Team Management</Link>
          </section>}
        </>}
      </>}
    </main>
  );
}
