import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  PlusCircle,
  MapPin,
  Clock,
  CheckSquare,
  Eye,
  Edit3,
  Users
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  Card,
  Button,
  Badge,
  PageHeader,
  Modal,
  InputField,
  SelectField,
  EmptyState
} from '../components/common/UI';
import { formatDate, todayISO } from '../utils/formatters';

export default function MeetingsPage() {
  const { db, canEdit, saveMeeting } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tab, setTab] = useState('all'); // all | upcoming | completed
  const [modalOpen, setModalOpen] = useState(false);
  const [viewMeeting, setViewMeeting] = useState(null);

  const activeMembers = useMemo(
    () => db.members.filter((m) => m.status === 'active'),
    [db.members]
  );

  const emptyForm = () => ({
    id: null,
    meetingCode: '',
    date: todayISO(),
    time: '10:30',
    location: '',
    agenda: '',
    status: 'upcoming',
    attendingMemberIds: activeMembers.map((m) => m.id),
    minutes: '',
    decisionsTaken: '',
    nextMeetingDate: ''
  });

  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (searchParams.get('action') === 'add' && canEdit) {
      setForm(emptyForm());
      setModalOpen(true);
      setSearchParams({});
    }
  }, [searchParams, canEdit]);

  const filteredMeetings = useMemo(() => {
    return [...db.meetings]
      .filter((m) => (tab === 'all' ? true : m.status === tab))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [db.meetings, tab]);

  const openScheduleModal = () => {
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEditModal = (mtg) => {
    setForm({
      ...mtg,
      attendingMemberIds:
        mtg.attendingMemberIds && mtg.attendingMemberIds.length > 0
          ? mtg.attendingMemberIds
          : activeMembers.map((m) => m.id)
    });
    setModalOpen(true);
  };

  const toggleMemberAttendance = (memberId) => {
    setForm((prev) => {
      const exists = prev.attendingMemberIds.includes(memberId);
      return {
        ...prev,
        attendingMemberIds: exists
          ? prev.attendingMemberIds.filter((id) => id !== memberId)
          : [...prev.attendingMemberIds, memberId]
      };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.location.trim() || !form.agenda.trim()) return;
    await saveMeeting(form);
    setModalOpen(false);
  };

  const getMemberName = (id) =>
    db.members.find((m) => m.id === id)?.fullName || id;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meeting Management"
        subtitle="Schedule SHG meetings, track attendance with member checkboxes, and record minutes"
        actions={
          canEdit && (
            <Button onClick={openScheduleModal}>
              <PlusCircle className="w-4 h-4" /> Schedule / Record Meeting
            </Button>
          )
        }
      />

      {/* Tabs */}
      <div className="flex gap-2">
        {[
          { key: 'all', label: `All Meetings (${db.meetings.length})` },
          {
            key: 'upcoming',
            label: `Upcoming (${db.meetings.filter((m) => m.status === 'upcoming').length})`
          },
          {
            key: 'completed',
            label: `Completed (${db.meetings.filter((m) => m.status === 'completed').length})`
          }
        ].map((item) => (
          <Button
            key={item.key}
            size="sm"
            variant={tab === item.key ? 'primary' : 'outline'}
            onClick={() => setTab(item.key)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {/* Meetings List */}
      {filteredMeetings.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarDays}
            title="No meetings found"
            description="Schedule an upcoming group meeting or record minutes from a recent session."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMeetings.map((mtg) => {
            const presentCount = mtg.attendingMemberIds?.length || 0;
            const totalCount =
              (mtg.attendingMemberIds?.length || 0) + (mtg.absentMemberIds?.length || 0);

            return (
              <Card key={mtg.id} className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-xs font-bold text-[#14532D] bg-[#E8F5E9] px-2.5 py-0.5 rounded-full">
                      {mtg.meetingCode}
                    </span>
                    <Badge variant={mtg.status === 'completed' ? 'green' : 'amber'}>
                      {mtg.status === 'completed' ? 'Completed' : 'Upcoming'}
                    </Badge>
                  </div>

                  <h3 className="text-base font-bold text-slate-900">{mtg.agenda}</h3>

                  <div className="mt-2.5 space-y-1 text-xs text-slate-600">
                    <p className="flex items-center gap-2">
                      <CalendarDays className="w-3.5 h-3.5 text-[#198754]" />
                      {formatDate(mtg.date)}
                      <Clock className="w-3.5 h-3.5 text-[#198754] ml-2" />
                      {mtg.time}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#198754]" />
                      {mtg.location}
                    </p>
                    {mtg.status === 'completed' && (
                      <p className="flex items-center gap-2 font-medium text-[#14532D]">
                        <Users className="w-3.5 h-3.5" />
                        Attendance: {presentCount} / {totalCount || activeMembers.length} present
                      </p>
                    )}
                  </div>

                  {mtg.decisionsTaken && (
                    <div className="mt-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-700">
                      <span className="font-semibold text-slate-900">Decisions: </span>
                      {mtg.decisionsTaken}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <Button size="sm" variant="ghost" onClick={() => setViewMeeting(mtg)}>
                    <Eye className="w-4 h-4" /> View Minutes
                  </Button>
                  {canEdit && (
                    <Button size="sm" variant="secondary" onClick={() => openEditModal(mtg)}>
                      <Edit3 className="w-4 h-4" />{' '}
                      {mtg.status === 'upcoming' ? 'Record Attendance & Minutes' : 'Edit'}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Schedule / Edit Meeting Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? `Update Meeting (${form.meetingCode})` : 'Schedule / Record Meeting'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <InputField
              label="Meeting Date"
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
            <InputField
              label="Time"
              type="time"
              required
              value={form.time}
              onChange={(e) => setForm({ ...form, time: e.target.value })}
            />
            <SelectField
              label="Meeting Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="upcoming">Upcoming (Scheduled)</option>
              <option value="completed">Completed (Record Attendance)</option>
            </SelectField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InputField
              label="Location"
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. Anganwadi Centre"
            />
            <InputField
              label="Next Meeting Date (Optional)"
              type="date"
              value={form.nextMeetingDate}
              onChange={(e) => setForm({ ...form, nextMeetingDate: e.target.value })}
            />
          </div>

          <InputField
            label="Meeting Agenda"
            required
            value={form.agenda}
            onChange={(e) => setForm({ ...form, agenda: e.target.value })}
            placeholder="e.g. Monthly savings collection & loan review"
          />

          {/* Attendance Checkboxes when Completed */}
          {form.status === 'completed' && (
            <div className="p-4 rounded-xl bg-[#E8F5E9]/60 border border-emerald-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-[#14532D] flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4" /> Member Attendance ({form.attendingMemberIds.length}/{activeMembers.length} Present)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        attendingMemberIds: activeMembers.map((m) => m.id)
                      }))
                    }
                    className="text-xs font-semibold text-[#198754] hover:underline"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, attendingMemberIds: [] }))}
                    className="text-xs text-slate-600 hover:underline"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                {activeMembers.map((m) => {
                  const checked = form.attendingMemberIds.includes(m.id);
                  return (
                    <label
                      key={m.id}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                        checked
                          ? 'bg-white border-emerald-300 text-slate-900 font-medium'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMemberAttendance(m.id)}
                        className="rounded text-[#198754]"
                      />
                      <span className="truncate">{m.fullName}</span>
                      <span className="text-[10px] text-slate-400 font-mono ml-auto">
                        {m.memberCode}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Meeting Minutes
            </label>
            <textarea
              rows={3}
              value={form.minutes}
              onChange={(e) => setForm({ ...form, minutes: e.target.value })}
              placeholder="Summary of discussions held during the meeting..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#198754]/30 focus:border-[#198754]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Important Decisions Taken
            </label>
            <textarea
              rows={2}
              value={form.decisionsTaken}
              onChange={(e) => setForm({ ...form, decisionsTaken: e.target.value })}
              placeholder="Resolutions approved by the group..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#198754]/30 focus:border-[#198754]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Meeting Record</Button>
          </div>
        </form>
      </Modal>

      {/* View Meeting Minutes Modal */}
      <Modal
        isOpen={Boolean(viewMeeting)}
        onClose={() => setViewMeeting(null)}
        title={viewMeeting ? `${viewMeeting.meetingCode} • Meeting Record` : 'Meeting Record'}
        maxWidth="max-w-xl"
      >
        {viewMeeting && (
          <div className="space-y-4 text-sm">
            <div className="flex justify-between items-start gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-900 text-base">{viewMeeting.agenda}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {formatDate(viewMeeting.date)} at {viewMeeting.time} • {viewMeeting.location}
                </p>
              </div>
              <Badge variant={viewMeeting.status === 'completed' ? 'green' : 'amber'}>
                {viewMeeting.status}
              </Badge>
            </div>

            {viewMeeting.minutes && (
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500 mb-1">Minutes</p>
                <p className="text-slate-700 bg-slate-50 p-3 rounded-lg">{viewMeeting.minutes}</p>
              </div>
            )}

            {viewMeeting.decisionsTaken && (
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500 mb-1">
                  Decisions Taken
                </p>
                <p className="text-[#14532D] bg-[#E8F5E9] p-3 rounded-lg">
                  {viewMeeting.decisionsTaken}
                </p>
              </div>
            )}

            {viewMeeting.status === 'completed' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/40">
                  <p className="text-xs font-bold text-[#14532D] mb-1.5">
                    Attending ({viewMeeting.attendingMemberIds?.length || 0})
                  </p>
                  <ul className="text-xs text-slate-700 space-y-1">
                    {(viewMeeting.attendingMemberIds || []).map((id) => (
                      <li key={id}>• {getMemberName(id)}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-lg border border-rose-200 bg-rose-50/40">
                  <p className="text-xs font-bold text-rose-800 mb-1.5">
                    Absent ({viewMeeting.absentMemberIds?.length || 0})
                  </p>
                  <ul className="text-xs text-slate-700 space-y-1">
                    {(viewMeeting.absentMemberIds || []).length === 0 ? (
                      <li className="text-slate-400">None (100% attendance)</li>
                    ) : (
                      viewMeeting.absentMemberIds.map((id) => (
                        <li key={id}>• {getMemberName(id)}</li>
                      ))
                    )}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
