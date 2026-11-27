import { useEffect, useState } from 'react';
import { CalendarDays, Check, FileText, Stethoscope, Users, X } from 'lucide-react';
import { api } from '../../services/api.js';
import { InlineMessage } from '../../components/common/InlineMessage.jsx';
import { MetricCard } from '../../components/common/MetricCard.jsx';
import { PageHeader } from '../../components/common/PageHeader.jsx';

const errorText = (error) => error.response?.data?.message || 'Request nahi ho saka. Connection check karein.';

export function DoctorDashboard({ section }) {
  const [summary, setSummary] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [records, setRecords] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    Promise.all([
      api.get('/doctor/dashboard'),
      api.get('/doctor/appointments'),
      api.get('/doctor/patients'),
    ]).then(([dashboardResponse, appointmentResponse, patientResponse]) => {
      setSummary(dashboardResponse.data.data);
      setAppointments(appointmentResponse.data.data.appointments);
      setPatients(patientResponse.data.data.patients);
    }).catch((request) => setError(errorText(request)));
  }, [refresh]);

  async function updateStatus(appointment, status) {
    setBusy(true);
    setError('');
    try {
      await api.patch(`/doctor/appointments/${appointment._id}`, { status });
      setRefresh((value) => value + 1);
    } catch (request) {
      setError(errorText(request));
    } finally {
      setBusy(false);
    }
  }

  async function openRecords(patient) {
    setError('');
    setSelectedPatient(patient);
    setRecords(null);
    try {
      const { data } = await api.get(`/doctor/patients/${patient.id}/records`);
      setRecords(data.data);
    } catch (request) {
      setError(errorText(request));
      setSelectedPatient(null);
    }
  }

  async function downloadReport(patientId, report) {
    setBusy(true);
    setError('');
    try {
      const response = await api.get(`/doctor/patients/${patientId}/reports/${report._id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = report.originalName;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (request) {
      setError(errorText(request));
    } finally {
      setBusy(false);
    }
  }

  const current = ['appointments', 'patients'].includes(section) ? section : 'overview';
  return (
    <>
      <PageHeader eyebrow="CLINIC WORKSPACE" title={current === 'patients' ? 'Shared patient records' : current === 'appointments' ? 'Appointments' : 'Doctor overview'} description="Review appointment requests and access patient records only when the patient has explicitly shared them." />
      <InlineMessage>{error}</InlineMessage>
      {current === 'overview' && <div className="grid gap-4 sm:grid-cols-2"><MetricCard label="Open appointments" value={summary?.upcomingAppointments ?? '—'} caption="Requested or confirmed" icon={CalendarDays} /><MetricCard label="Patients sharing records" value={summary?.consentedPatients ?? '—'} caption="Active consented care relationships" icon={Users} /></div>}
      {current === 'appointments' && <Appointments appointments={appointments} busy={busy} onStatus={updateStatus} />}
      {current === 'patients' && (
        <div className="grid gap-5 xl:grid-cols-[.65fr_1.35fr]">
          <section className="surface-card"><h2 className="mb-4 font-semibold text-navy-900">Patients who shared records</h2>{patients.length ? <div className="space-y-2">{patients.map((patient) => <button key={patient.id} className={`w-full rounded-xl border p-4 text-left hover:border-teal-300 ${selectedPatient?.id === patient.id ? 'border-teal-500 bg-teal-50' : 'border-slate-200'}`} onClick={() => openRecords(patient)}><p className="font-medium text-slate-800">{patient.name}</p><p className="mt-1 text-xs text-slate-500">{patient.email}</p></button>)}</div> : <p className="text-sm text-slate-500">No patients have shared records with you.</p>}</section>
          <section className="surface-card">
            {!selectedPatient && <div className="py-12 text-center text-sm text-slate-500"><Stethoscope className="mx-auto mb-3 text-teal-600" />Choose a patient to view consented records.</div>}
            {selectedPatient && !records && <p className="text-sm text-slate-500">Loading authorized records…</p>}
            {records && <PatientRecords records={records} onDownload={(report) => downloadReport(selectedPatient.id, report)} busy={busy} />}
          </section>
        </div>
      )}
    </>
  );
}

function Appointments({ appointments, busy, onStatus }) {
  return <section className="surface-card">
    <h2 className="mb-4 font-semibold text-navy-900">Appointment requests</h2>
    {appointments.length ? <div className="space-y-3">{appointments.map((item) => <article key={item._id} className="rounded-xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-slate-800">{item.patient?.name || 'Patient'}</p><p className="text-xs text-slate-500">{item.patient?.email} · {new Date(item.scheduledAt).toLocaleString()}</p></div><span className="badge-blue">{item.status}</span></div>
      <p className="mt-3 text-sm text-slate-700">{item.reason}</p><p className="mt-1 text-xs text-slate-500">Health record sharing: {item.shareRecords ? 'patient consented' : 'not shared'}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {item.status === 'requested' && <button className="btn-small" disabled={busy} onClick={() => onStatus(item, 'confirmed')}><Check size={15} /> Confirm</button>}
        {item.status === 'confirmed' && <button className="btn-small" disabled={busy} onClick={() => onStatus(item, 'completed')}><Check size={15} /> Mark complete</button>}
        {['requested', 'confirmed'].includes(item.status) && <button className="btn-small btn-small-muted" disabled={busy} onClick={() => onStatus(item, 'cancelled')}><X size={15} /> Cancel</button>}
      </div>
    </article>)}</div> : <p className="text-sm text-slate-500">No appointments yet.</p>}
  </section>;
}

function PatientRecords({ records, onDownload, busy }) {
  return <>
    <div className="flex items-start gap-3 border-b border-slate-100 pb-4"><span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-700"><Users size={20} /></span><div><h2 className="font-semibold text-navy-900">{records.patient.name}</h2><p className="text-xs text-slate-500">{records.patient.email} · patient consent active</p></div></div>
    <h3 className="mt-5 font-medium text-slate-800">Glucose history</h3>
    {records.glucose.length ? <div className="table-scroll mt-2"><table className="data-table"><thead><tr><th>Value</th><th>Context</th><th>Measured</th></tr></thead><tbody>{records.glucose.slice(0, 20).map((item) => <tr key={item._id}><td>{item.value} mg/dL</td><td>{item.context}</td><td>{new Date(item.measuredAt).toLocaleDateString()}</td></tr>)}</tbody></table></div> : <p className="mt-2 text-sm text-slate-500">No readings shared.</p>}
    <h3 className="mt-5 font-medium text-slate-800">Educational screenings</h3>
    {records.screenings.length ? <div className="mt-2 space-y-2">{records.screenings.slice(0, 10).map((item) => <div key={item._id} className="rounded-lg bg-slate-50 p-3 text-sm"><span className="font-medium">{item.riskBand}</span> · {Math.round(item.riskProbability * 100)}% model output <span className="text-slate-500">· {new Date(item.createdAt).toLocaleDateString()}</span></div>)}</div> : <p className="mt-2 text-sm text-slate-500">No screening results shared.</p>}
    <h3 className="mt-5 font-medium text-slate-800">Shared reports</h3>
    {records.reports.length ? <div className="mt-2 space-y-2">{records.reports.map((report) => <div key={report._id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3"><span className="flex min-w-0 items-center gap-2 truncate text-sm"><FileText size={16} />{report.originalName}</span><button className="btn-small" disabled={busy} onClick={() => onDownload(report)}>Download</button></div>)}</div> : <p className="mt-2 text-sm text-slate-500">No reports shared.</p>}
  </>;
}
