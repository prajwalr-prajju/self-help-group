import React, { useState } from 'react';
import {
  Bell,
  CalendarDays,
  PiggyBank,
  AlertTriangle,
  Megaphone,
  Check,
  Info
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  Card,
  Button,
  Badge,
  PageHeader,
  Modal,
  InputField,
  EmptyState
} from '../components/common/UI';
import { formatDate } from '../utils/formatters';

export default function NotificationsPage() {
  const {
    canEdit,
    allNotifications,
    addAnnouncement,
    markNotificationRead
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ title: '', message: '' });

  const handlePost = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) return;
    await addAnnouncement(form);
    setForm({ title: '', message: '' });
    setModalOpen(false);
  };

  const iconForType = (type) => {
    switch (type) {
      case 'meeting':
        return CalendarDays;
      case 'savings':
        return PiggyBank;
      case 'overdue':
      case 'installment':
      case 'loan_request':
        return AlertTriangle;
      default:
        return Megaphone;
    }
  };

  const badgeForPriority = (priority, type) => {
    if (type === 'overdue' || priority === 'high') return <Badge variant="red">Action Needed</Badge>;
    if (priority === 'medium') return <Badge variant="amber">Reminder</Badge>;
    return <Badge variant="green">Notice</Badge>;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications & Reminders"
        subtitle="Automatic reminders for upcoming meetings, pending savings, loan installments & group notices"
        actions={
          canEdit && (
            <Button onClick={() => setModalOpen(true)}>
              <Megaphone className="w-4 h-4" /> Post Announcement
            </Button>
          )
        }
      />

      {/* Honest In-App Banner */}
      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-700" />
        <p>
          <strong>In-App Notifications Active:</strong> Reminders are generated dynamically from your SHG records. External SMS / WhatsApp alerts are not configured in this deployment.
        </p>
      </div>

      {allNotifications.length === 0 ? (
        <Card>
          <EmptyState
            icon={Bell}
            title="All caught up!"
            description="No pending reminders or announcements right now."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {allNotifications.map((item) => {
            const Icon = iconForType(item.type);
            return (
              <Card
                key={item.id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  item.read ? 'opacity-70' : 'border-l-4 border-l-[#198754]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-[#E8F5E9] text-[#14532D] shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                      {badgeForPriority(item.priority, item.type)}
                    </div>
                    <p className="text-sm text-slate-600 mt-1">{item.message}</p>
                    <p className="text-xs text-slate-400 mt-1">{formatDate(item.date)}</p>
                  </div>
                </div>

                {!item.isAuto && !item.read && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => markNotificationRead(item.id)}
                  >
                    <Check className="w-4 h-4" /> Mark Read
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Post Group Announcement"
        maxWidth="max-w-md"
      >
        <form onSubmit={handlePost} className="space-y-4">
          <InputField
            label="Announcement Title"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Annual Audit Date Announced"
          />
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Message <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Write details for all SHG members..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Publish Announcement</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
