import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowDownToLine, CalendarDays, CheckCircle2, FileText, HeartPulse,
  MessageCircle, Plus, Send, ShieldCheck, Trash2, Upload,
} from 'lucide-react';
import { api } from '../../services/api.js';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { MetricCard } from '../../components/common/MetricCard.jsx';
import { InlineMessage } from '../../components/common/InlineMessage.jsx';

const requestError = (error) => error.response?.data?.message || 'Request nahi ho saka. Backend connection check karke try karein.';
const GlucoseChart = lazy(() => import('../../components/charts/GlucoseChart.jsx').then((module) => ({ default: module.GlucoseChart })));
const bandLabel = { lower: 'Lower screening range', elevated: 'Elevated screening range', higher: 'Higher screening range' };
const bandClass = { lower: 'badge-green', elevated: 'badge-amber', higher: 'badge-red' };
const todayDateTime = () => {
  const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
  return now.toISOString().slice(0, 16);
};

const screeningFields = [
  ['pregnancies', 'Pregnancies', 0, 20, 1],
  ['glucose', 'Glucose (mg/dL)', 0, 300, 0.1],
  ['bloodPressure', 'Blood pressure (mmHg)', 0, 200, 0.1],
  ['skinThickness', 'Skin thickness (mm)', 0, 100, 0.1],
  ['insulin', 'Insulin (mu U/mL)', 0, 1000, 0.1],
  ['bmi', 'BMI', 0, 100, 0.1],
  ['diabetesPedigreeFunction', 'Pedigree function', 0, 3, 0.001],
  ['age', 'Age (years)', 21, 100, 1],
];

function Surface({ children, className = '' }) {
  return <section className={`surface-card ${className}`}>{children}</section>;
}

function EmptyState({ children }) {
  return <div className="rounded-xl border border-dashed border-slate-300 px-5 py-8 text-center text-sm text-slate-500">{children}</div>;
}

function DeferredGlucoseChart({ readings, height }) {
  return <Suspense fallback={<div className="empty-chart">Loading chart…</div>}><GlucoseChart readings={readings} height={height} /></Suspense>;
}

export function PatientDashboard({ section }) {
  const [overview, setOverview] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [readings, setReadings] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [reports, setReports] = useState([]);
  const [guidance, setGuidance] = useState(null);
  const [glucoseForm, setGlucoseForm] = useState({ value: '', context: 'fasting', measuredAt: todayDateTime(), note: '' });
  const [screenForm, setScreenForm] = useState(Object.fromEntries(screeningFields.map(([key]) => [key, ''])));
  const [acceptedDisclaimer, setAcceptedDisclaimer] = useState(false);
  const [screeningResult, setScreeningResult] = useState(null);
  const [appointmentForm, setAppointmentForm] = useState({ doctorId: '', scheduledAt: '', reason: '', shareRecords: false });
  const [reportFile, setReportFile] = useState(null);
  const [question, setQuestion] = useState('');
  const [aiConsent, setAiConsent] = useState(false);
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    api.get('/patient/dashboard')
      .then(({ data }) => setOverview(data.data))
      .catch((request) => setError(requestError(request)));
  }, [refresh]);

  useEffect(() => {
    setError('');
    if (section === 'glucose') {
      api.get('/patient/glucose').then(({ data }) => setReadings(data.data.readings)).catch((request) => setError(requestError(request)));
    }
    if (section === 'appointments') {
      Promise.all([api.get('/patient/appointments'), api.get('/patient/doctors')])
        .then(([appt, doctorList]) => {
          setAppointments(appt.data.data.appointments);
          setDoctors(doctorList.data.data.doctors);
        })
        .catch((request) => setError(requestError(request)));
    }
    if (section === 'reports') {
      api.get('/patient/reports').then(({ data }) => setReports(data.data.reports)).catch((request) => setError(requestError(request)));
    }
    if (section === 'guidance') {
      api.get('/patient/guidance').then(({ data }) => setGuidance(data.data)).catch((request) => setError(requestError(request)));
    }
  }, [section, refresh]);

  const chartReadings = useMemo(() => overview?.glucose || [], [overview]);
  const latestReading = chartReadings.at(-1);
  const latestScreening = overview?.screenings?.[0];

  async function submitAction(action, successText) {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await action();
      setSuccess(successText);
      setRefresh((value) => value + 1);
      return true;
    } catch (request) {
      setError(requestError(request));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveGlucose(event) {
    event.preventDefault();
    const saved = await submitAction(async () => {
      await api.post('/patient/glucose', {
        ...glucoseForm,
        value: Number(glucoseForm.value),
        measuredAt: new Date(glucoseForm.measuredAt).toISOString(),
      });
      setGlucoseForm({ value: '', context: 'fasting', measuredAt: todayDateTime(), note: '' });
    }, 'Glucose reading saved.');
    if (saved) {
      try {
        const { data } = await api.get('/patient/glucose');
        setReadings(data.data.readings);
      } catch (request) {
        setError(requestError(request));
      }
    }
  }

  async function removeGlucose(id) {
    const deleted = await submitAction(() => api.delete(`/patient/glucose/${id}`), 'Reading deleted.');
    if (deleted) {
      try {
        const { data } = await api.get('/patient/glucose');
        setReadings(data.data.readings);
      } catch (request) {
        setError(requestError(request));
      }
    }
  }

  async function runScreening(event) {
    event.preventDefault();
    if (!acceptedDisclaimer) {
      setError('Please acknowledge the educational screening limitation before continuing.');
      return;
    }
    await submitAction(async () => {
      const features = Object.fromEntries(Object.entries(screenForm).map(([key, value]) => [key, Number(value)]));
      const { data } = await api.post('/patient/screenings', { ...features, disclaimerAccepted: true });
      setScreeningResult(data.data.screening);
      setScreenForm(Object.fromEntries(screeningFields.map(([key]) => [key, ''])));
    }, 'Screening completed.');
  }

  async function requestAppointment(event) {
    event.preventDefault();
    await submitAction(async () => {
      await api.post('/patient/appointments', {
        ...appointmentForm,
        scheduledAt: new Date(appointmentForm.scheduledAt).toISOString(),
      });
      setAppointmentForm({ doctorId: '', scheduledAt: '', reason: '', shareRecords: false });
      const { data } = await api.get('/patient/appointments');
      setAppointments(data.data.appointments);
    }, 'Appointment request sent.');
  }

  async function toggleRecordSharing(appointment) {
    await submitAction(async () => {
      await api.patch(`/patient/appointments/${appointment._id}/records-consent`, {
        shareRecords: !appointment.shareRecords,
      });
      const { data } = await api.get('/patient/appointments');
      setAppointments(data.data.appointments);
    }, appointment.shareRecords ? 'Record access withdrawn.' : 'Record access enabled.');
  }

  async function uploadReport(event) {
    event.preventDefault();
    if (!reportFile) {
      setError('Choose a PDF, JPEG, or PNG report first.');
      return;
    }
    await submitAction(async () => {
      const formData = new FormData();
      formData.append('report', reportFile);
      await api.post('/patient/reports', formData);
      setReportFile(null);
      const { data } = await api.get('/patient/reports');
      setReports(data.data.reports);
    }, 'Report uploaded securely.');
  }

  async function downloadReport(report) {
    setBusy(true);
    setError('');
    try {
      const response = await api.get(`/patient/reports/${report._id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = report.originalName;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (request) {
      setError(requestError(request));
    } finally {
      setBusy(false);
    }
  }

  async function deleteReport(report) {
    await submitAction(async () => {
      await api.delete(`/patient/reports/${report._id}`);
      setReports((items) => items.filter((item) => item._id !== report._id));
    }, 'Report deleted.');
  }

  async function sendQuestion(event) {
    event.preventDefault();
    if (!aiConsent) {
      setError('Please consent to sending this question to the AI provider.');
      return;
    }
    const currentQuestion = question.trim();
    setQuestion('');
    const messageId = `${Date.now()}-${Math.random()}`;
    setMessages((items) => [...items, { id: messageId, role: 'user', text: currentQuestion }]);
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/assistant', { message: currentQuestion, consent: true });
      setMessages((items) => [...items, { role: 'assistant', text: data.data.answer }]);
    } catch (request) {
      setError(requestError(request));
      setQuestion(currentQuestion);
      setMessages((items) => items.filter((item) => item.id !== messageId));
    } finally {
      setBusy(false);
    }
  }

  const sectionMap = {
    overview: <Overview readings={chartReadings} latestReading={latestReading} latestScreening={latestScreening} appointments={overview?.appointments || []} onOpen={() => {}} />,
    glucose: <GlucoseSection readings={readings} form={glucoseForm} setForm={setGlucoseForm} onSave={saveGlucose} onDelete={removeGlucose} busy={busy} />,
    screening: <ScreeningSection form={screenForm} setForm={setScreenForm} accepted={acceptedDisclaimer} setAccepted={setAcceptedDisclaimer} result={screeningResult || latestScreening} onSubmit={runScreening} busy={busy} />,
    appointments: <AppointmentsSection doctors={doctors} appointments={appointments} form={appointmentForm} setForm={setAppointmentForm} onSubmit={requestAppointment} onToggleSharing={toggleRecordSharing} busy={busy} />,
    reports: <ReportsSection reports={reports} file={reportFile} setFile={setReportFile} onSubmit={uploadReport} onDownload={downloadReport} onDelete={deleteReport} busy={busy} />,
    assistant: <AssistantSection messages={messages} question={question} setQuestion={setQuestion} consent={aiConsent} setConsent={setAiConsent} onSubmit={sendQuestion} busy={busy} />,
    guidance: <GuidanceSection guidance={guidance} />,
  };
  const titles = {
    overview: ['YOUR HEALTH SPACE', 'Good to see you', 'A simple view of your recent health activity.'],
    glucose: ['DAILY TRACKING', 'Glucose log', 'Record readings from your meter and review your own trends.'],
    screening: ['EDUCATIONAL TOOL', 'Diabetes risk screening', 'Use measured health information only. This is not a diagnosis.'],
    appointments: ['CARE TEAM', 'Appointments', 'Request a visit with an available doctor. Sharing health records is optional.'],
    reports: ['YOUR DOCUMENTS', 'Medical reports', 'Upload and manage your own PDF or image reports.'],
    assistant: ['AI HEALTH ASSISTANT', 'Ask a general health question', 'Do not include your name, contact details, or other identifying information.'],
    guidance: ['EVERYDAY WELLNESS', 'Diet & lifestyle', 'General ideas for discussion with your healthcare professional.'],
  };
  const current = titles[section] ? section : 'overview';

  return (
    <>
      <PageHeader eyebrow={titles[current][0]} title={titles[current][1]} description={titles[current][2]} />
      <InlineMessage>{error}</InlineMessage>
      <InlineMessage tone="success">{success}</InlineMessage>
      {sectionMap[current] || sectionMap.overview}
    </>
  );
}

function Overview({ readings, latestReading, latestScreening, appointments }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Latest glucose" value={latestReading ? `${latestReading.value} mg/dL` : '—'} caption={latestReading ? new Date(latestReading.measuredAt).toLocaleString() : 'No readings saved'} icon={Activity} />
        <MetricCard label="Recent readings" value={readings.length} caption="Recorded in the past 7 days" icon={HeartPulse} />
        <MetricCard label="Latest screening" value={latestScreening ? bandLabel[latestScreening.riskBand] : 'Not taken'} caption={latestScreening ? new Date(latestScreening.createdAt).toLocaleDateString() : 'Requires a trained ML model'} icon={ShieldCheck} />
        <MetricCard label="Upcoming visits" value={appointments.length} caption="Requested or confirmed" icon={CalendarDays} />
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.4fr_.8fr]">
        <Surface>
          <div className="mb-5 flex items-center justify-between">
            <div><h2 className="font-semibold text-navy-900">Glucose trend</h2><p className="mt-1 text-xs text-slate-500">Your recorded readings from the last 7 days</p></div>
            <Activity className="text-teal-600" size={20} />
          </div>
          <DeferredGlucoseChart readings={readings} />
        </Surface>
        <Surface>
          <h2 className="font-semibold text-navy-900">Recent appointments</h2>
          <div className="mt-4 space-y-3">
            {appointments.length ? appointments.map((item) => (
              <div key={item._id} className="rounded-xl bg-slate-50 p-4">
                <p className="font-medium text-slate-800">{item.doctor?.name || 'Doctor'}</p>
                <p className="mt-1 text-xs text-slate-500">{new Date(item.scheduledAt).toLocaleString()}</p>
                <span className="mt-2 inline-flex badge-blue">{item.status}</span>
              </div>
            )) : <EmptyState>No appointment requests yet.</EmptyState>}
          </div>
        </Surface>
      </div>
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        Screening results are educational only. The current model uses historical Pima women data and is not validated for other populations.
      </div>
    </div>
  );
}

function GlucoseSection({ readings, form, setForm, onSave, onDelete, busy }) {
  return (
    <div className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]">
      <Surface>
        <h2 className="mb-5 font-semibold text-navy-900">Add a reading</h2>
        <form className="space-y-4" onSubmit={onSave}>
          <label className="field-label">Glucose (mg/dL)
            <input className="field-input" type="number" min="20" max="1000" step="0.1" required value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
          </label>
          <label className="field-label">Reading context
            <select className="field-input" value={form.context} onChange={(e) => setForm({ ...form, context: e.target.value })}>
              <option value="fasting">Fasting</option><option value="before-meal">Before meal</option><option value="after-meal">After meal</option><option value="bedtime">Bedtime</option><option value="random">Random</option>
            </select>
          </label>
          <label className="field-label">Date and time
            <input className="field-input" type="datetime-local" required value={form.measuredAt} onChange={(e) => setForm({ ...form, measuredAt: e.target.value })} />
          </label>
          <label className="field-label">Note <span className="font-normal text-slate-400">(optional)</span>
            <textarea className="field-input min-h-20" maxLength="300" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </label>
          <button className="btn-primary w-full justify-center" disabled={busy}><Plus size={17} /> Save reading</button>
        </form>
      </Surface>
      <div className="space-y-5">
        <Surface><h2 className="mb-4 font-semibold text-navy-900">Your readings</h2><DeferredGlucoseChart readings={readings} /></Surface>
        <Surface>
          <h2 className="mb-4 font-semibold text-navy-900">Recent entries</h2>
          {readings.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Value</th><th>Context</th><th>Time</th><th /></tr></thead><tbody>
            {readings.slice(0, 20).map((item) => <tr key={item._id}><td className="font-semibold">{item.value} mg/dL</td><td>{item.context}</td><td>{new Date(item.measuredAt).toLocaleString()}</td><td><button className="icon-button text-red-600" onClick={() => onDelete(item._id)} aria-label="Delete reading"><Trash2 size={16} /></button></td></tr>)}
          </tbody></table></div> : <EmptyState>No readings saved. Add your first reading above.</EmptyState>}
        </Surface>
      </div>
    </div>
  );
}

function ScreeningSection({ form, setForm, accepted, setAccepted, result, onSubmit, busy }) {
  return (
    <div className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
      <Surface>
        <h2 className="mb-1 font-semibold text-navy-900">Measured health information</h2>
        <p className="mb-5 text-xs leading-5 text-slate-500">Fill in values from reliable measurements or records. No values are estimated by the app.</p>
        <form onSubmit={onSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            {screeningFields.map(([key, label, min, max, step]) => (
              <label className="field-label" key={key}>{label}
                <input className="field-input" type="number" min={min} max={max} step={step} required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
              </label>
            ))}
          </div>
          <label className="mt-5 flex items-start gap-3 rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">
            <input className="mt-1" type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
            <span>I understand this is educational screening, not diagnosis or treatment advice. The source dataset is historical Pima women data and has not been validated for other populations.</span>
          </label>
          <button className="btn-primary mt-5" disabled={busy || !accepted}><HeartPulse size={17} /> Run screening</button>
        </form>
      </Surface>
      <Surface>
        <h2 className="font-semibold text-navy-900">Screening result</h2>
        {result ? (
          <div className="mt-5">
            <span className={bandClass[result.riskBand]}>{bandLabel[result.riskBand]}</span>
            <p className="mt-4 text-4xl font-semibold text-navy-900">{Math.round(result.riskProbability * 100)}%</p>
            <p className="mt-2 text-sm text-slate-600">Model-estimated probability for this dataset—not an individual medical risk assessment.</p>
            <p className="mt-4 text-xs text-slate-500">Model: {result.modelVersion} · {new Date(result.createdAt).toLocaleString()}</p>
          </div>
        ) : <div className="mt-5"><EmptyState>No screening result yet. A result appears only after the trained ML service returns a valid prediction.</EmptyState></div>}
        <div className="mt-6 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
          Model evaluation uses a held-out split of a small historical dataset. It is not a clinical device and should not guide treatment decisions.
        </div>
      </Surface>
    </div>
  );
}

function AppointmentsSection({ doctors, appointments, form, setForm, onSubmit, onToggleSharing, busy }) {
  return (
    <div className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]">
      <Surface>
        <h2 className="mb-5 font-semibold text-navy-900">Request an appointment</h2>
        {doctors.length ? <form className="space-y-4" onSubmit={onSubmit}>
          <label className="field-label">Doctor
            <select className="field-input" required value={form.doctorId} onChange={(e) => setForm({ ...form, doctorId: e.target.value })}>
              <option value="">Choose a doctor</option>{doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
            </select>
          </label>
          <label className="field-label">Preferred date and time
            <input className="field-input" type="datetime-local" min={todayDateTime()} required value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} />
          </label>
          <label className="field-label">Reason for visit
            <textarea className="field-input min-h-24" minLength="4" maxLength="500" required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          </label>
          <label className="flex items-start gap-3 text-sm leading-5 text-slate-600">
            <input className="mt-1" type="checkbox" checked={form.shareRecords} onChange={(e) => setForm({ ...form, shareRecords: e.target.checked })} />
            Allow this doctor to view my saved glucose, screening, and report records for this appointment. This is optional.
          </label>
          <button className="btn-primary" disabled={busy}><CalendarDays size={17} /> Send request</button>
        </form> : <EmptyState>No active doctors are available yet. Ask an administrator to add a doctor account.</EmptyState>}
      </Surface>
      <Surface>
        <h2 className="mb-4 font-semibold text-navy-900">Appointment history</h2>
        {appointments.length ? <div className="space-y-3">{appointments.map((item) => (
          <article key={item._id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-100 p-4">
            <div><p className="font-medium text-slate-800">{item.doctor?.name || 'Doctor'}</p><p className="mt-1 text-sm text-slate-500">{new Date(item.scheduledAt).toLocaleString()}</p><p className="mt-2 text-sm">{item.reason}</p><p className="mt-1 text-xs text-slate-500">Record sharing: {item.shareRecords ? 'consented' : 'not shared'}</p>
              {(item.shareRecords || ['confirmed', 'completed'].includes(item.status)) && <button className="mt-2 text-xs font-semibold text-teal-700 underline" disabled={busy} onClick={() => onToggleSharing(item)}>{item.shareRecords ? 'Withdraw record access' : 'Share records with this doctor'}</button>}
            </div>
            <span className="badge-blue">{item.status}</span>
          </article>
        ))}</div> : <EmptyState>No appointment requests yet.</EmptyState>}
      </Surface>
    </div>
  );
}

function ReportsSection({ reports, file, setFile, onSubmit, onDownload, onDelete, busy }) {
  return (
    <div className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]">
      <Surface>
        <h2 className="mb-2 font-semibold text-navy-900">Upload a report</h2>
        <p className="mb-5 text-sm text-slate-500">PDF, JPEG, or PNG only. Maximum 10 MB. Files are private and accessed through authenticated endpoints.</p>
        <form onSubmit={onSubmit} className="space-y-4">
          <label className="field-label">Choose file
            <input className="field-input" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>
          {file && <p className="text-xs text-slate-500">{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</p>}
          <button className="btn-primary" disabled={busy || !file}><Upload size={17} /> Upload report</button>
        </form>
      </Surface>
      <Surface>
        <h2 className="mb-4 font-semibold text-navy-900">Saved reports</h2>
        {reports.length ? <div className="divide-y divide-slate-100">{reports.map((report) => (
          <div key={report._id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0">
            <div className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-700"><FileText size={19} /></span><div className="min-w-0"><p className="truncate font-medium text-slate-800">{report.originalName}</p><p className="text-xs text-slate-500">{new Date(report.createdAt).toLocaleDateString()} · {(report.size / 1024).toFixed(0)} KB</p></div></div>
            <div className="flex gap-2"><button className="icon-button" disabled={busy} onClick={() => onDownload(report)} aria-label="Download report"><ArrowDownToLine size={17} /></button><button className="icon-button text-red-600" disabled={busy} onClick={() => onDelete(report)} aria-label="Delete report"><Trash2 size={17} /></button></div>
          </div>
        ))}</div> : <EmptyState>No reports uploaded yet.</EmptyState>}
      </Surface>
    </div>
  );
}

function AssistantSection({ messages, question, setQuestion, consent, setConsent, onSubmit, busy }) {
  return (
    <div className="mx-auto max-w-3xl">
      <Surface>
        <div className="mb-4 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-700"><MessageCircle size={20} /></span><div><h2 className="font-semibold text-navy-900">Hindi + English health information</h2><p className="text-xs text-slate-500">General education only, not diagnosis or treatment.</p></div></div>
        <div className="mb-5 min-h-64 space-y-3 rounded-xl bg-slate-50 p-4">
          {messages.length ? messages.map((message, index) => <div key={message.id || `${message.role}-${index}`} className={`chat-message ${message.role === 'user' ? 'chat-user' : 'chat-assistant'}`}><strong>{message.role === 'user' ? 'You' : 'GlucoCare AI'}</strong><p className="mt-1 whitespace-pre-wrap">{message.text}</p></div>) : <EmptyState>Ask a general health question in Hindi or English. Do not send personal identifiers or urgent symptoms.</EmptyState>}
        </div>
        <form onSubmit={onSubmit} className="space-y-4">
          <label className="field-label">Your question
            <textarea className="field-input min-h-24" maxLength="2000" required value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Example: What are some general ways people track glucose trends?" />
          </label>
          <label className="flex items-start gap-3 text-xs leading-5 text-slate-600"><input className="mt-1" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />I consent to sending this message to the configured AI provider. The app does not attach my account identity, but I will not include personal or identifying health details.</label>
          <button className="btn-primary" disabled={busy || !question.trim() || !consent}><Send size={16} /> Send question</button>
        </form>
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">For emergencies or urgent symptoms, contact local emergency services or a clinician. AI responses can be inaccurate.</p>
      </Surface>
    </div>
  );
}

function GuidanceSection({ guidance }) {
  if (!guidance) return <div className="page-message">Loading guidance…</div>;
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_.7fr]">
      <Surface>
        <h2 className="font-semibold text-navy-900">Everyday ideas to discuss with your care team</h2>
        <ul className="mt-5 space-y-3">{guidance.items.map((item) => <li className="flex gap-3 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700" key={item}><CheckCircle2 className="mt-1 shrink-0 text-teal-600" size={17} />{item}</li>)}</ul>
      </Surface>
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
        <h2 className="font-semibold">Important</h2>
        <p className="mt-2">{guidance.disclaimer}</p>
        <p className="mt-3">Nutrition needs differ by person, medication, culture, pregnancy, and other health conditions. Don’t stop or change treatment based on this page.</p>
      </div>
    </div>
  );
}
