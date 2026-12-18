import { useEffect, useState } from "react";
import QRCode from "qrcode";
import api from "../api/axios";

const Field = ({ label, ...props }) => (
  <label className="block"><span className="form-label">{label}</span><input className="form-input" required {...props} /></label>
);
const Code = ({ value, onChange }) => (
  <Field label="6-digit code" inputMode="numeric" maxLength={6} pattern="[0-9]{6}" value={value} onChange={(e) => onChange(e.target.value)} />
);

export default function SecuritySettings() {
  const [enabled, setEnabled] = useState(null);
  const [setup, setSetup] = useState(null);
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [auth, setAuth] = useState({ currentPassword: "", otp: "" });
  const [msg, setMsg] = useState("");

  useEffect(() => { api.get("/auth/2fa").then((r) => setEnabled(r.data.enabled)).catch(() => setMsg("Could not load security settings. Reload the page.")); }, []);

  const run = (fn) => async (e) => {
    e.preventDefault();
    setMsg("");
    try { await fn(); } catch (err) { setMsg(err.response?.data?.message || "Something went wrong. Try again."); }
  };

  const changePassword = run(async () => {
    if (pw.newPassword !== pw.confirm) return setMsg("The new passwords do not match.");
    const { data } = await api.post("/auth/change-password", { currentPassword: pw.currentPassword, newPassword: pw.newPassword });
    localStorage.setItem("bix_admin_token", data.token);
    setPw({ currentPassword: "", newPassword: "", confirm: "" });
    setMsg("Password changed.");
  });

  const submitAuth = run(async () => {
    const body = { currentPassword: auth.currentPassword, otp: auth.otp || undefined };
    if (enabled || setup) {
      await api.post(enabled ? "/auth/2fa/disable" : "/auth/2fa/enable", body);
      setMsg(enabled ? "Authenticator turned off." : "Authenticator turned on.");
      setEnabled(!enabled);
      setSetup(null);
      setAuth({ currentPassword: "", otp: "" });
    } else {
      const { data } = await api.post("/auth/2fa/setup", body);
      setSetup({ secret: data.secret, qr: await QRCode.toDataURL(data.uri) });
    }
  });

  const set = (state, setter, k) => ({ type: "password", value: state[k], onChange: (e) => setter({ ...state, [k]: e.target.value }) });

  const card = "bg-white rounded-xl border border-black/10 p-6 space-y-4";
  const step = (n, text) => (
    <li className="flex gap-3 items-start"><span className="shrink-0 w-7 h-7 rounded-full bg-primary text-white text-sm font-bold flex items-center justify-center">{n}</span><span className="pt-0.5">{text}</span></li>
  );
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Account security</h1>
        <p className="text-textmuted">Protect the admin panel with a password and a code from your phone.</p>
      </div>
      {msg && <p role="status" className="bg-white border border-primary/20 rounded-lg p-4 font-medium">{msg}</p>}
      <div className="grid lg:grid-cols-5 gap-6 items-start">
        {enabled !== null && (
          <form onSubmit={submitAuth} className={`${card} lg:col-span-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-primary">Google Authenticator</h2>
              <span className={`text-sm font-semibold px-3 py-1 rounded-full ${enabled ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{enabled ? "On: your account is protected" : "Off: password only"}</span>
            </div>
            {enabled ? (
              <p>Login now needs your password and the code from your phone. To change phones, turn this off and set it up again.</p>
            ) : (
              <ol className="space-y-3">
                {step(1, "Install Google Authenticator on your phone.")}
                {step(2, "Enter your current password below and press “Show QR code”.")}
                {step(3, "Scan the QR code in the app, type the 6-digit code and press “Turn on”.")}
              </ol>
            )}
            {setup && (
              <div className="flex flex-col items-center gap-2 rounded-lg bg-background p-4">
                <img src={setup.qr} alt="QR code for your authenticator app" className="w-48 h-48" />
                <p className="text-sm break-all text-center">Can’t scan? Type this key: <strong>{setup.secret}</strong></p>
              </div>
            )}
            <Field label="Current password" autoComplete="current-password" {...set(auth, setAuth, "currentPassword")} />
            {(enabled || setup) && <Code value={auth.otp} onChange={(otp) => setAuth({ ...auth, otp })} />}
            <button className="btn-primary w-full">{enabled ? "Turn off" : setup ? "Turn on" : "Show QR code"}</button>
          </form>
        )}
        <form onSubmit={changePassword} className={`${card} lg:col-span-2`}>
          <h2 className="text-lg font-bold text-primary">Change password</h2>
          <Field label="Current password" autoComplete="current-password" {...set(pw, setPw, "currentPassword")} />
          <Field label="New password" autoComplete="new-password" {...set(pw, setPw, "newPassword")} />
          <Field label="Repeat new password" autoComplete="new-password" {...set(pw, setPw, "confirm")} />
          <button className="btn-primary w-full">Change password</button>
        </form>
      </div>
    </div>
  );
}
