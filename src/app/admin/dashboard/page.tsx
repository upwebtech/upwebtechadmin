'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  FolderKanban,
  CheckSquare,
  TrendingUp,
  Receipt,
  TrendingDown,
  DollarSign,
  Plus,
  ArrowUpRight,
  FileSpreadsheet,
  Clock3,
  BriefcaseBusiness,
  CircleAlert,
  Wallet,
  ArrowRight,
} from 'lucide-react';
import { store } from '@/lib/db/store';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { exportFinancialReport } from '@/lib/excel/excelService';
import Link from 'next/link';

const money = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);

const dateLabel = (value?: string) => {
  if (!value) return 'Not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

function MetricCard({
  label,
  value,
  note,
  icon: Icon,
  tone = 'cyan',
}: {
  label: string;
  value: string | number;
  note: string;
  icon: React.ElementType;
  tone?: 'cyan' | 'blue' | 'emerald' | 'amber' | 'rose' | 'violet';
}) {
  const tones = {
    cyan: 'bg-cyan-400/10 text-cyan-300 ring-cyan-400/15',
    blue: 'bg-blue-400/10 text-blue-300 ring-blue-400/15',
    emerald: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/15',
    amber: 'bg-amber-400/10 text-amber-300 ring-amber-400/15',
    rose: 'bg-rose-400/10 text-rose-300 ring-rose-400/15',
    violet: 'bg-violet-400/10 text-violet-300 ring-violet-400/15',
  };

  return (
    <div className="group rounded-2xl border border-slate-800/90 bg-slate-900/80 p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-slate-700 hover:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-400">{label}</p>
          <p className="mt-3 break-words text-2xl font-bold tracking-tight text-white">{value}</p>
        </div>
        <div className={`rounded-xl p-2.5 ring-1 ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-3 text-[11px] leading-5 text-slate-500">{note}</p>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [, setTick] = useState(0);
  const [currentDate, setCurrentDate] = useState<Date | null>(null);

  useEffect(() => store.subscribe(() => setTick((tick) => tick + 1)), []);
  useEffect(() => {
    setCurrentDate(new Date());
  }, []);

  const clients = store.clients;
  const workers = store.workers;
  const projects = store.projects;
  const tasks = store.tasks;
  const invoices = store.invoices;
  const expenses = store.expenses;
  const activityLogs = store.activityLogs;

  const financials = useMemo(() => {
    const revenue = invoices.reduce((sum, invoice) => sum + invoice.paidAmount, 0);
    const expenseTotal = expenses.reduce((sum, expense) => sum + expense.amount, 0);
    const outstanding = invoices
      .filter((invoice) => invoice.status !== 'PAID')
      .reduce((sum, invoice) => sum + invoice.total - invoice.paidAmount, 0);
    return {
      revenue,
      expenseTotal,
      outstanding,
      profit: revenue - expenseTotal,
      margin: revenue > 0 ? ((revenue - expenseTotal) / revenue) * 100 : 0,
    };
  }, [invoices, expenses]);

  const activeProjects = projects.filter(
    (project) => project.status !== 'COMPLETED' && project.status !== 'CANCELLED',
  );
  const reviewTasks = tasks.filter((task) => task.status === 'IN_REVIEW');
  const openTasks = tasks.filter((task) => task.status !== 'DONE');

  const dueSoonCount = projects.filter((project) => {
    if (!currentDate || !project.deadline || project.status === 'COMPLETED' || project.status === 'CANCELLED') return false;
    const deadline = new Date(project.deadline);
    const today = new Date(currentDate);
    today.setHours(0, 0, 0, 0);
    const nextWeek = new Date(today);
    nextWeek.setDate(nextWeek.getDate() + 7);
    return !Number.isNaN(deadline.getTime()) && deadline >= today && deadline <= nextWeek;
  }).length;

  const overdueCount = projects.filter((project) => {
    if (!currentDate || !project.deadline || project.status === 'COMPLETED' || project.status === 'CANCELLED') return false;
    const deadline = new Date(project.deadline);
    const today = new Date(currentDate);
    today.setHours(0, 0, 0, 0);
    return !Number.isNaN(deadline.getTime()) && deadline < today;
  }).length;

  return (
    <div className="space-y-7">
      <section className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950/30 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-cyan-300">
              Admin workspace
            </span>
            <span className="text-[11px] text-slate-500">UP Web Tech · Business overview</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Good to see you.</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Keep track of projects, team activity and business finances from one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => exportFinancialReport(invoices, expenses)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-300" />
            Export report
          </button>
          <Link
            href="/admin/projects"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-950/30 transition hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" />
            New project
          </Link>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Business snapshot</h2>
            <p className="mt-0.5 text-xs text-slate-500">Current totals from your workspace records</p>
          </div>
          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">Live workspace data</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Total clients" value={clients.length} note="Clients in your records" icon={Users} tone="blue" />
          <MetricCard label="Active projects" value={activeProjects.length} note={`${dueSoonCount} deadlines in the next 7 days`} icon={FolderKanban} tone="cyan" />
          <MetricCard label="Tasks in progress" value={openTasks.length} note={`${reviewTasks.length} currently awaiting review`} icon={CheckSquare} tone="amber" />
          <MetricCard label="Team members" value={workers.length} note="Workers registered in the workspace" icon={BriefcaseBusiness} tone="violet" />
          <MetricCard label="Collected revenue" value={money(financials.revenue)} note="Payments recorded as received" icon={TrendingUp} tone="emerald" />
          <MetricCard label="Outstanding invoices" value={money(financials.outstanding)} note="Remaining amount on unpaid invoices" icon={Receipt} tone="rose" />
          <MetricCard label="Total expenses" value={money(financials.expenseTotal)} note="Expenses recorded in the ledger" icon={TrendingDown} tone="amber" />
          <MetricCard label="Operating balance" value={money(financials.profit)} note={`${financials.margin.toFixed(1)}% of collected revenue · before tax`} icon={Wallet} tone="emerald" />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 xl:col-span-2">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Project pipeline</h2>
              <p className="mt-1 text-xs text-slate-500">Latest projects and their current delivery status</p>
            </div>
            <Link href="/admin/projects" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200">
              All projects <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {activeProjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 px-4 py-10 text-center">
              <FolderKanban className="mx-auto h-6 w-6 text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-300">No active projects</p>
              <p className="mt-1 text-xs text-slate-500">Create a project to start tracking delivery.</p>
              <Link href="/admin/projects" className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-cyan-300">
                Create project <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-4 font-semibold">Project</th>
                    <th className="pb-3 pr-4 font-semibold">Client</th>
                    <th className="pb-3 pr-4 font-semibold">Assigned to</th>
                    <th className="pb-3 pr-4 font-semibold">Status</th>
                    <th className="pb-3 pr-4 font-semibold">Deadline</th>
                    <th className="pb-3 text-right font-semibold">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {activeProjects.slice(0, 6).map((project) => (
                    <tr key={project.id} className="transition hover:bg-slate-800/30">
                      <td className="py-3 pr-4">
                        <p className="max-w-[180px] truncate font-semibold text-slate-200">{project.name}</p>
                        <p className="mt-1 font-mono text-[10px] text-slate-500">{project.projectCode}</p>
                      </td>
                      <td className="py-3 pr-4 text-slate-400">{project.clientName}</td>
                      <td className="py-3 pr-4 text-slate-400">{project.assignedWorkerName || 'Unassigned'}</td>
                      <td className="py-3 pr-4"><StatusBadge status={project.status} /></td>
                      <td className="py-3 pr-4 whitespace-nowrap text-slate-400">{dateLabel(project.deadline)}</td>
                      <td className="py-3 text-right font-semibold text-slate-200">{money(project.finalPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">Needs attention</h2>
                <p className="mt-1 text-xs text-slate-500">Items that may need your review</p>
              </div>
              <CircleAlert className="h-4 w-4 text-amber-300" />
            </div>
            <div className="space-y-2">
              <Link href="/admin/tasks" className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/50 p-3 transition hover:border-slate-700">
                <span className="flex items-center gap-2 text-xs text-slate-300"><CheckSquare className="h-4 w-4 text-amber-300" /> Tasks awaiting QA</span>
                <span className="text-sm font-bold text-white">{reviewTasks.length}</span>
              </Link>
              <Link href="/admin/projects" className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/50 p-3 transition hover:border-slate-700">
                <span className="flex items-center gap-2 text-xs text-slate-300"><Clock3 className="h-4 w-4 text-rose-300" /> Overdue projects</span>
                <span className="text-sm font-bold text-white">{overdueCount}</span>
              </Link>
              <Link href="/admin/invoices" className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/50 p-3 transition hover:border-slate-700">
                <span className="flex items-center gap-2 text-xs text-slate-300"><Receipt className="h-4 w-4 text-cyan-300" /> Pending invoices</span>
                <span className="text-sm font-bold text-white">{invoices.filter((invoice) => invoice.status !== 'PAID').length}</span>
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <h2 className="text-sm font-semibold text-white">Quick actions</h2>
            <p className="mt-1 text-xs text-slate-500">Jump straight into daily operations</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link href="/admin/clients" className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white">
                <Users className="mb-2 h-4 w-4 text-blue-300" /> Clients
              </Link>
              <Link href="/admin/tasks" className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white">
                <CheckSquare className="mb-2 h-4 w-4 text-amber-300" /> Tasks
              </Link>
              <Link href="/admin/invoices" className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white">
                <Receipt className="mb-2 h-4 w-4 text-emerald-300" /> Invoices
              </Link>
              <Link href="/admin/expenses" className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white">
                <DollarSign className="mb-2 h-4 w-4 text-rose-300" /> Expenses
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Recent activity</h2>
            <p className="mt-1 text-xs text-slate-500">Latest updates recorded in the activity log</p>
          </div>
          <Link href="/admin/activity" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200">
            View activity <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {activityLogs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-700 px-4 py-6 text-center text-xs text-slate-500">No activity has been recorded yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
            {activityLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-xs font-semibold text-cyan-300">{log.userName}</span>
                  <span className="shrink-0 text-[10px] text-slate-500">{log.createdAt}</span>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-300">{log.description}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
