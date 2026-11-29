"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, ClipboardList, CreditCard, Link2, MonitorX, Smartphone, ShieldAlert } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { buildIncidentReport, incidentGuidance, incidentTypes, type IncidentGuidance } from "@/lib/incidentReport";

const guidanceIcons: Record<IncidentGuidance["incidentType"], LucideIcon> = {
  "Suspicious message": ShieldAlert,
  "Clicked suspicious link": Link2,
  "Shared card details": CreditCard,
  "Shared BLIK code": Smartphone,
  "Remote access request": MonitorX,
  "Investment scam": ShieldAlert
};

export default function ReportPage() {
  const [incidentType, setIncidentType] = useState<string>(incidentTypes[0]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [whatHappened, setWhatHappened] = useState("");
  const [dataShared, setDataShared] = useState("");
  const [contact, setContact] = useState("");
  const [actionsTaken, setActionsTaken] = useState("");

  const report = useMemo(
    () => buildIncidentReport({ incidentType, date, whatHappened, dataShared, contact, actionsTaken }),
    [actionsTaken, contact, dataShared, date, incidentType, whatHappened]
  );

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-white p-6 shadow-soft">
        <p className="font-bold text-tealguard">Incident guidance</p>
        <h1 className="mt-2 text-3xl font-black text-ink sm:text-4xl">Report a scam or suspicious attempt</h1>
        <p className="mt-3 max-w-3xl text-slate-600">
          Practical steps for different incident types, plus a copyable summary you can share with a bank, family member
          or support contact.
        </p>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        {incidentGuidance.map((section) => {
          const Icon = guidanceIcons[section.incidentType];

          return (
            <article key={section.title} className="rounded-3xl border border-teal-100 bg-white p-6 shadow-soft">
              <h2 className="flex items-start gap-3 text-xl font-black text-ink">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-tealguard">
                  <Icon aria-hidden="true" size={22} />
                </span>
                {section.title}
              </h2>
              <ul className="mt-5 space-y-3 text-slate-700">
                {section.items.map((item) => (
                  <li key={item} className="flex gap-3">
                    <span aria-hidden="true" className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-tealguard" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </section>

      <section className="rounded-3xl border border-cyan-100 bg-cyan-50 p-6 text-cyan-950 shadow-soft">
        <h2 className="text-2xl font-black">Official reporting guidance</h2>
        <p className="mt-3 leading-7">
          For real incidents, use official channels only. Search manually for CERT Polska, NASK, Policja and your bank
          official hotline. Do not use links from suspicious messages to report or verify an incident.
        </p>
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-3xl border border-teal-100 bg-white p-6 shadow-soft">
          <h2 className="flex items-center gap-2 text-2xl font-black text-ink">
            <ClipboardList aria-hidden="true" className="text-tealguard" size={24} />
            Incident report generator
          </h2>
          <div className="mt-5 grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-black text-ink">Incident type</span>
                <select
                  value={incidentType}
                  onChange={(event) => setIncidentType(event.target.value)}
                  className="mt-2 min-h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 focus:border-tealguard focus:outline-hidden focus:ring-4 focus:ring-teal-200"
                >
                  {incidentTypes.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-black text-ink">Date</span>
                <input
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  className="mt-2 min-h-12 w-full rounded-2xl border border-slate-200 px-4 focus:border-tealguard focus:outline-hidden focus:ring-4 focus:ring-teal-200"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-sm font-black text-ink">What happened?</span>
              <textarea
                value={whatHappened}
                onChange={(event) => setWhatHappened(event.target.value)}
                rows={4}
                className="mt-2 w-full rounded-3xl border border-slate-200 px-4 py-4 focus:border-tealguard focus:outline-hidden focus:ring-4 focus:ring-teal-200"
              />
            </label>

            <label className="block">
              <span className="text-sm font-black text-ink">What data was shared?</span>
              <textarea
                value={dataShared}
                onChange={(event) => setDataShared(event.target.value)}
                rows={3}
                placeholder="Np. kod BLIK, dane karty, login, telefon, brak danych"
                className="mt-2 w-full rounded-3xl border border-slate-200 px-4 py-4 focus:border-tealguard focus:outline-hidden focus:ring-4 focus:ring-teal-200"
              />
            </label>

            <label className="block">
              <span className="text-sm font-black text-ink">Suspicious phone, email or link</span>
              <input
                value={contact}
                onChange={(event) => setContact(event.target.value)}
                className="mt-2 min-h-12 w-full rounded-2xl border border-slate-200 px-4 focus:border-tealguard focus:outline-hidden focus:ring-4 focus:ring-teal-200"
              />
            </label>

            <label className="block">
              <span className="text-sm font-black text-ink">Actions already taken</span>
              <textarea
                value={actionsTaken}
                onChange={(event) => setActionsTaken(event.target.value)}
                rows={3}
                placeholder="Np. nie kliknięto linku, zablokowano kartę, kontakt z bankiem"
                className="mt-2 w-full rounded-3xl border border-slate-200 px-4 py-4 focus:border-tealguard focus:outline-hidden focus:ring-4 focus:ring-teal-200"
              />
            </label>
          </div>
        </div>

        <div className="rounded-3xl border border-teal-100 bg-white p-6 shadow-soft">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-red-700">
              <AlertTriangle aria-hidden="true" size={22} />
            </span>
            <h2 className="text-2xl font-black text-ink">Copyable summary</h2>
          </div>
          <div className="mt-5 rounded-3xl border border-slate-100 bg-slate-50 p-5">
            <pre className="whitespace-pre-wrap font-sans text-base leading-7 text-ink">{report}</pre>
          </div>
          <div className="mt-5">
            <CopyButton text={report} label="Copy incident report" />
          </div>
        </div>
      </section>
    </div>
  );
}
