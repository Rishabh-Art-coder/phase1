import { ArrowRight, Activity, BrainCircuit, HeartPulse, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

const features = [
  { icon: Activity, title: 'Glucose journal', copy: 'Record readings and understand your trends over time.' },
  { icon: BrainCircuit, title: 'Research-based screening', copy: 'A real, evaluated ML model provides educational screening—not a diagnosis.' },
  { icon: ShieldCheck, title: 'Consent-first care', copy: 'Choose when a doctor can view your health history.' },
];

export function LandingPage() {
  return (
    <main className="min-h-screen bg-slate-50">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 lg:px-8">
        <Link to="/" className="flex items-center gap-2 font-bold text-navy-800">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-100 text-teal-700"><HeartPulse /></span>
          <span>GlucoCare <span className="text-teal-600">AI</span></span>
        </Link>
        <nav className="flex items-center gap-3">
          <Link className="btn-quiet" to="/login">Sign in</Link>
          <Link className="btn-primary" to="/register">Create account <ArrowRight size={16} /></Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-10 lg:grid-cols-[1.05fr_.95fr] lg:px-8 lg:pt-20">
        <div>
          <span className="eyebrow"><HeartPulse size={15} /> HEALTH, WITH MORE CLARITY</span>
          <h1 className="mt-5 max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-navy-900 sm:text-6xl">
            Small steps. <span className="text-teal-600">Better health</span> conversations.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
            Track glucose, keep your health records together, and prepare for more informed conversations with your care team.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn-primary px-5 py-3">Get started <ArrowRight size={17} /></Link>
            <a href="#how-it-works" className="btn-outline px-5 py-3">How it works</a>
          </div>
          <p className="mt-6 flex items-start gap-2 text-sm text-slate-500">
            <ShieldCheck className="mt-0.5 shrink-0 text-teal-600" size={17} />
            Educational health support only. Not a diagnosis or substitute for professional care.
          </p>
        </div>
        <div className="rounded-3xl bg-gradient-to-br from-navy-800 to-teal-700 p-6 text-white shadow-xl sm:p-10">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-teal-100">YOUR HEALTH JOURNEY</p>
              <h2 className="mt-2 text-2xl font-semibold">More informed, together.</h2>
            </div>
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10"><Activity size={25} /></span>
          </div>
          <div className="mt-8 grid gap-3">
            {['Track your own readings', 'Keep reports in one place', 'Share records with consent'].map((item, index) => (
              <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/10 p-4" key={item}>
                <span className="grid h-8 w-8 place-items-center rounded-full bg-white/15 text-sm font-semibold">{index + 1}</span>
                <span className="font-medium">{item}</span>
              </div>
            ))}
          </div>
          <p className="mt-6 text-xs leading-5 text-teal-50/80">
            Screening currently uses a public historical dataset with limited population scope. Results are not clinically validated.
          </p>
        </div>
      </section>

      <section id="how-it-works" className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="max-w-2xl">
            <p className="eyebrow">TOOLS FOR EVERYDAY CARE</p>
            <h2 className="mt-3 text-3xl font-semibold text-navy-900">A calmer way to keep track.</h2>
          </div>
          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {features.map(({ icon: Icon, title, copy }) => (
              <article className="rounded-2xl border border-slate-200 p-6" key={title}>
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700"><Icon size={22} /></span>
                <h3 className="mt-5 font-semibold text-navy-900">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{copy}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
