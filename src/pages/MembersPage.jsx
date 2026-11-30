import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  UserPlus,
  Search,
  Eye,
  Edit3,
  UserX,
  UserCheck,
  Users,
  Phone,
  MapPin,
  Briefcase
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  Card,
  Button,
  Badge,
  PageHeader,
  Modal,
  ConfirmDialog,
  InputField,
  SelectField,
  EmptyState
} from '../components/common/UI';
import {
  formatCurrency,
  formatDate,
  isValidIndianMobile,
  todayISO
} from '../utils/formatters';
import { computeLoanSummary } from '../utils/finance';

const emptyForm = {
  fullName: '',
  age: '',
  mobile: '',
  address: '',
  joiningDate: todayISO(),
  occupation: '',
  status: 'active',
  photoDataUrl: ''
};

export default function MembersPage() {
  const {
    db,
    currentUser,
    isMember,
    canEdit,
    addMember,
    updateMember,
    toggleMemberStatus
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});

  const [profileMember, setProfileMember] = useState(null);
  const [confirmToggle, setConfirmToggle] = useState(null);

  useEffect(() => {
    if (searchParams.get('action') === 'add' && canEdit) {
      openAddModal();
      setSearchParams({});
    }
  }, [searchParams, canEdit]);

  const enrichedMembers = useMemo(() => {
    return db.members
      .filter((m) => (!isMember ? true : m.id === currentUser?.memberId))
      .map((member) => {
        const totalSavings = db.savings
          .filter((s) => !s.isReversed && s.memberId === member.id)
          .reduce((sum, s) => sum + Number(s.amount || 0), 0);

        const memberLoans = db.loans.filter((l) => l.memberId === member.id);
        const activeLoans = memberLoans.filter((l) => l.status === 'active');

        const totalRepayments = db.repayments
          .filter((r) => !r.isReversed && r.memberId === member.id)
          .reduce((sum, r) => sum + Number(r.amount || 0), 0);

        const outstandingBalance = activeLoans.reduce(
          (sum, loan) => sum + computeLoanSummary(loan, db.repayments).remainingBalance,
          0
        );

        const memberTransactions = db.transactions
          .filter((tx) => tx.memberId === member.id)
          .sort((a, b) => String(b.date).localeCompare(String(a.date)));

        return {
          ...member,
          totalSavings,
          activeLoansCount: activeLoans.length,
          totalRepayments,
          outstandingBalance,
          memberTransactions
        };
      });
  }, [db.members, db.savings, db.loans, db.repayments, db.transactions, isMember, currentUser]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedMembers.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        String(m.mobile || '').includes(q)
      );
    });
  }, [enrichedMembers, search, statusFilter]);

  const openAddModal = () => {
    setEditingMember(null);
    setForm({ ...emptyForm, joiningDate: todayISO() });
    setErrors({});
    setFormOpen(true);
  };

  const openEditModal = (member) => {
    setEditingMember(member);
    setForm({
      fullName: member.fullName || '',
      age: member.age || '',
      mobile: member.mobile || '',
      address: member.address || '',
      joiningDate: member.joiningDate || todayISO(),
      occupation: member.occupation || '',
      status: member.status || 'active',
      photoDataUrl: member.photoDataUrl || ''
    });
    setErrors({});
    setFormOpen(true);
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      setErrors((prev) => ({ ...prev, photo: 'Photo must be under 500 KB' }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, photoDataUrl: reader.result }));
      setErrors((prev) => ({ ...prev, photo: '' }));
    };
    reader.readAsDataURL(file);
  };

  const validate = () => {
    const nextErr = {};
    if (!form.fullName.trim()) nextErr.fullName = 'Full name is required.';
    if (!isValidIndianMobile(form.mobile)) {
      nextErr.mobile = 'Enter a valid 10-digit Indian mobile number.';
    }
    if (!form.address.trim()) nextErr.address = 'Address is required.';
    if (!form.joiningDate) nextErr.joiningDate = 'Joining date is required.';
    if (form.age && (Number(form.age) < 18 || Number(form.age) > 100)) {
      nextErr.age = 'Age must be between 18 and 100.';
    }
    setErrors(nextErr);
    return Object.keys(nextErr).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    if (editingMember) {
      await updateMember(editingMember.id, form);
    } else {
      await addMember(form);
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isMember ? 'My Member Profile' : 'Member Management'}
        subtitle={
          isMember
            ? 'Your registered SHG profile and financial summary'
            : `${db.members.length} total members (${db.members.filter((m) => m.status === 'active').length} active)`
        }
        actions={
          canEdit && (
            <Button onClick={openAddModal}>
              <UserPlus className="w-4 h-4" /> Add New Member
            </Button>
          )
        }
      />

      {/* Search & Status Filters */}
      {!isMember && (
        <Card padding="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by member name, Member ID (SHG-M001), or mobile..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#198754]/30 focus:border-[#198754]"
              />
            </div>
            <div className="flex gap-2">
              {['all', 'active', 'inactive'].map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={statusFilter === st ? 'primary' : 'outline'}
                  onClick={() => setStatusFilter(st)}
                  className="capitalize"
                >
                  {st}
                </Button>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Members Table */}
      <Card padding="p-0 overflow-hidden">
        {filteredMembers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No members match your filter"
            description="Try clearing the search query or add a new SHG member."
            action={
              canEdit && (
                <Button size="sm" onClick={openAddModal}>
                  <UserPlus className="w-4 h-4" /> Add Member
                </Button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Member ID</th>
                  <th className="px-4 py-3">Full Name</th>
                  <th className="px-4 py-3">Mobile</th>
                  <th className="px-4 py-3 text-right">Total Savings</th>
                  <th className="px-4 py-3 text-right">Outstanding Loan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMembers.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#14532D]">
                      {m.memberCode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {m.photoDataUrl ? (
                          <img
                            src={m.photoDataUrl}
                            alt={m.fullName}
                            className="w-8 h-8 rounded-full object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#E8F5E9] text-[#14532D] font-bold text-xs flex items-center justify-center">
                            {m.fullName.charAt(0)}
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-slate-900">{m.fullName}</p>
                          <p className="text-xs text-slate-500">{m.occupation || 'Member'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{m.mobile}</td>
                    <td className="px-4 py-3 text-right font-semibold text-[#198754]">
                      {formatCurrency(m.totalSavings)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-800">
                      {formatCurrency(m.outstandingBalance)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={m.status === 'active' ? 'green' : 'red'}>
                        {m.status === 'active' ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setProfileMember(m)}
                          title="View Profile"
                        >
                          <Eye className="w-4 h-4" /> View
                        </Button>
                        {canEdit && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEditModal(m)}
                              title="Edit Member"
                            >
                              <Edit3 className="w-4 h-4" /> Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className={
                                m.status === 'active' ? 'text-rose-600' : 'text-[#198754]'
                              }
                              onClick={() => setConfirmToggle(m)}
                            >
                              {m.status === 'active' ? (
                                <>
                                  <UserX className="w-4 h-4" /> Deactivate
                                </>
                              ) : (
                                <>
                                  <UserCheck className="w-4 h-4" /> Activate
                                </>
                              )}
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add / Edit Member Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingMember ? `Edit Member (${editingMember.memberCode})` : 'Register New SHG Member'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InputField
              label="Full Name"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              error={errors.fullName}
              placeholder="e.g. Lakshmi Devi"
            />
            <InputField
              label="Mobile Number"
              required
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              error={errors.mobile}
              placeholder="10-digit mobile number"
              maxLength={10}
            />
            <InputField
              label="Age (Optional)"
              type="number"
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
              error={errors.age}
              placeholder="e.g. 34"
            />
            <InputField
              label="Joining Date"
              type="date"
              required
              value={form.joiningDate}
              onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
              error={errors.joiningDate}
            />
            <InputField
              label="Occupation (Optional)"
              value={form.occupation}
              onChange={(e) => setForm({ ...form, occupation: e.target.value })}
              placeholder="e.g. Tailoring, Dairy"
            />
            <SelectField
              label="Membership Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </SelectField>
          </div>

          <InputField
            label="Address"
            required
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            error={errors.address}
            placeholder="House no, cross, village/town"
          />

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Profile Photo (Optional)
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="text-xs text-slate-600"
            />
            {errors.photo && <p className="text-xs text-rose-600 mt-1">{errors.photo}</p>}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              {editingMember ? 'Update Member' : 'Register Member'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Member Profile Modal */}
      <Modal
        isOpen={Boolean(profileMember)}
        onClose={() => setProfileMember(null)}
        title="Member Profile & Financial Summary"
        maxWidth="max-w-2xl"
      >
        {profileMember && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3.5">
                {profileMember.photoDataUrl ? (
                  <img
                    src={profileMember.photoDataUrl}
                    alt={profileMember.fullName}
                    className="w-14 h-14 rounded-full object-cover border"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#E8F5E9] text-[#14532D] font-bold text-xl flex items-center justify-center">
                    {profileMember.fullName.charAt(0)}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-slate-900">
                      {profileMember.fullName}
                    </h3>
                    <Badge variant={profileMember.status === 'active' ? 'green' : 'red'}>
                      {profileMember.status}
                    </Badge>
                  </div>
                  <p className="text-xs font-mono text-[#198754] font-semibold">
                    {profileMember.memberCode} • Joined {formatDate(profileMember.joiningDate)}
                  </p>
                </div>
              </div>
            </div>

            {/* Personal Details */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm bg-slate-50 p-3.5 rounded-xl">
              <div className="flex items-center gap-2 text-slate-700">
                <Phone className="w-4 h-4 text-[#198754]" />
                <span>{profileMember.mobile}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <Briefcase className="w-4 h-4 text-[#198754]" />
                <span>
                  {profileMember.occupation || 'N/A'}
                  {profileMember.age ? ` • ${profileMember.age} yrs` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <MapPin className="w-4 h-4 text-[#198754] shrink-0" />
                <span className="truncate">{profileMember.address}</span>
              </div>
            </div>

            {/* Financial Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-[#E8F5E9] border border-emerald-200">
                <p className="text-[11px] font-medium text-[#14532D]">Total Savings</p>
                <p className="text-base font-bold text-[#14532D] mt-0.5">
                  {formatCurrency(profileMember.totalSavings)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200">
                <p className="text-[11px] font-medium text-sky-900">Active Loans</p>
                <p className="text-base font-bold text-sky-900 mt-0.5">
                  {profileMember.activeLoansCount}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-[11px] font-medium text-emerald-900">Total Repayments</p>
                <p className="text-base font-bold text-emerald-900 mt-0.5">
                  {formatCurrency(profileMember.totalRepayments)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <p className="text-[11px] font-medium text-amber-900">Outstanding Loan</p>
                <p className="text-base font-bold text-amber-900 mt-0.5">
                  {formatCurrency(profileMember.outstandingBalance)}
                </p>
              </div>
            </div>

            {/* Transaction History */}
            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-2">
                Member Transaction History
              </h4>
              <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Description</th>
                      <th className="px-3 py-2">Method</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {profileMember.memberTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-4 text-center text-slate-400">
                          No transactions yet
                        </td>
                      </tr>
                    ) : (
                      profileMember.memberTransactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="px-3 py-2 whitespace-nowrap">{formatDate(tx.date)}</td>
                          <td className="px-3 py-2">{tx.description}</td>
                          <td className="px-3 py-2">{tx.paymentMethod}</td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {formatCurrency(tx.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Deactivate / Activate Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(confirmToggle)}
        onClose={() => setConfirmToggle(null)}
        onConfirm={() => toggleMemberStatus(confirmToggle.id)}
        title={
          confirmToggle?.status === 'active'
            ? 'Deactivate Member'
            : 'Reactivate Member'
        }
        message={`Are you sure you want to ${
          confirmToggle?.status === 'active' ? 'deactivate' : 'activate'
        } ${confirmToggle?.fullName} (${confirmToggle?.memberCode})? Historical records will be preserved.`}
        confirmText={confirmToggle?.status === 'active' ? 'Deactivate' : 'Activate'}
        danger={confirmToggle?.status === 'active'}
      />
    </div>
  );
}
