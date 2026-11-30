import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Save,
  UserPlus,
  KeyRound,
  LogOut,
  Cloud,
  Database,
  RotateCcw,
  Trash2,
  Languages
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
  SelectField
} from '../components/common/UI';
import { getStoredFirebaseConfig } from '../services/firebase';

export default function SettingsPage() {
  const {
    db,
    group,
    currentUser,
    canEdit,
    isLeader,
    language,
    firebaseActive,
    isDemoMode,
    updateGroupSettings,
    addUserAccount,
    toggleUserStatus,
    changePassword,
    resetDemoData,
    clearDemoKeepGroup,
    configureFirebase,
    disconnectFirebase,
    logout
  } = useApp();

  const navigate = useNavigate();

  const [groupForm, setGroupForm] = useState({
    name: group.name || '',
    registrationNumber: group.registrationNumber || '',
    village: group.village || '',
    district: group.district || '',
    formationDate: group.formationDate || '',
    leaderName: group.leaderName || '',
    leaderPhone: group.leaderPhone || '',
    openingCashBalance: String(group.openingCashBalance ?? 0),
    defaultSavingsFrequency: group.defaultSavingsFrequency || 'Monthly',
    defaultSavingsAmount: String(group.defaultSavingsAmount ?? 100),
    currency: group.currency || 'INR',
    defaultInterestRate: String(group.defaultInterestRate ?? 12),
    defaultInterestMethod: group.defaultInterestMethod || 'simple_annual',
    defaultTenureMonths: String(group.defaultTenureMonths ?? 12),
    defaultInstallmentFrequency: group.defaultInstallmentFrequency || 'Monthly',
    language: language || 'en'
  });

  const [pwdForm, setPwdForm] = useState({ current: '', next: '', confirm: '' });
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    role: 'member',
    memberId: ''
  });

  const existingFb = getStoredFirebaseConfig() || {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: ''
  };
  const [fbForm, setFbForm] = useState(existingFb);

  const [confirmResetDemo, setConfirmResetDemo] = useState(false);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);

  const handleSaveGroup = async (e) => {
    e.preventDefault();
    await updateGroupSettings({
      ...groupForm,
      openingCashBalance: Number(groupForm.openingCashBalance || 0),
      defaultSavingsAmount: Number(groupForm.defaultSavingsAmount || 100),
      defaultInterestRate: Number(groupForm.defaultInterestRate || 12),
      defaultTenureMonths: Number(groupForm.defaultTenureMonths || 12)
    });
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (pwdForm.next !== pwdForm.confirm) {
      alert('New password and confirmation do not match.');
      return;
    }
    const ok = await changePassword(pwdForm.current, pwdForm.next);
    if (ok) setPwdForm({ current: '', next: '', confirm: '' });
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    const ok = await addUserAccount(newUserForm);
    if (ok) {
      setUserModalOpen(false);
      setNewUserForm({
        name: '',
        username: '',
        email: '',
        password: '',
        role: 'member',
        memberId: ''
      });
    }
  };

  const handleConnectFirebase = async (e) => {
    e.preventDefault();
    await configureFirebase(fbForm);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="System & Group Settings"
        subtitle="Configure SHG profile, interest rules, language (English/Kannada), users & database mode"
        actions={
          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
          >
            <LogOut className="w-4 h-4" /> Logout
          </Button>
        }
      />

      {/* Language Selector (Available to all roles) */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#E8F5E9] text-[#14532D]">
              <Languages className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Language Preference / ಭಾಷೆ ಆಯ್ಕೆ
              </h3>
              <p className="text-xs text-slate-500">
                Switch interface between English and Kannada (ಕನ್ನಡ)
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={language === 'en' ? 'primary' : 'outline'}
              onClick={() => {
                setGroupForm((f) => ({ ...f, language: 'en' }));
                updateGroupSettings({ language: 'en' });
              }}
            >
              English
            </Button>
            <Button
              size="sm"
              variant={language === 'kn' ? 'primary' : 'outline'}
              onClick={() => {
                setGroupForm((f) => ({ ...f, language: 'kn' }));
                updateGroupSettings({ language: 'kn' });
              }}
            >
              ಕನ್ನಡ (Kannada)
            </Button>
          </div>
        </div>
      </Card>

      {/* Group & Financial Configuration (Leader Editable) */}
      {isLeader && (
        <Card>
          <h3 className="text-base font-bold text-slate-900 mb-4">
            SHG Group Profile & Financial Rules
          </h3>
          <form onSubmit={handleSaveGroup} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <InputField
                label="Group Name"
                required
                value={groupForm.name}
                onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
              />
              <InputField
                label="Registration Number"
                value={groupForm.registrationNumber}
                onChange={(e) =>
                  setGroupForm({ ...groupForm, registrationNumber: e.target.value })
                }
              />
              <InputField
                label="Formation Date"
                type="date"
                value={groupForm.formationDate}
                onChange={(e) => setGroupForm({ ...groupForm, formationDate: e.target.value })}
              />
              <InputField
                label="Village / Town"
                value={groupForm.village}
                onChange={(e) => setGroupForm({ ...groupForm, village: e.target.value })}
              />
              <InputField
                label="District & State"
                value={groupForm.district}
                onChange={(e) => setGroupForm({ ...groupForm, district: e.target.value })}
              />
              <InputField
                label="Group Leader Name (Sanchalika)"
                value={groupForm.leaderName}
                onChange={(e) => setGroupForm({ ...groupForm, leaderName: e.target.value })}
              />
              <InputField
                label="Leader Phone"
                value={groupForm.leaderPhone}
                onChange={(e) => setGroupForm({ ...groupForm, leaderPhone: e.target.value })}
              />
              <InputField
                label="Opening Cash Balance (₹)"
                type="number"
                value={groupForm.openingCashBalance}
                onChange={(e) =>
                  setGroupForm({ ...groupForm, openingCashBalance: e.target.value })
                }
              />
              <InputField
                label="Default Currency"
                disabled
                value="INR (₹)"
              />
              <SelectField
                label="Default Savings Frequency"
                value={groupForm.defaultSavingsFrequency}
                onChange={(e) =>
                  setGroupForm({ ...groupForm, defaultSavingsFrequency: e.target.value })
                }
              >
                <option value="Monthly">Monthly</option>
                <option value="Weekly">Weekly</option>
              </SelectField>
              <InputField
                label="Default Savings Amount (₹)"
                type="number"
                value={groupForm.defaultSavingsAmount}
                onChange={(e) =>
                  setGroupForm({ ...groupForm, defaultSavingsAmount: e.target.value })
                }
              />
              <SelectField
                label="Default Interest Method"
                value={groupForm.defaultInterestMethod}
                onChange={(e) =>
                  setGroupForm({ ...groupForm, defaultInterestMethod: e.target.value })
                }
              >
                <option value="simple_annual">Simple Interest (% per annum)</option>
                <option value="simple_monthly">Simple Interest (% per month)</option>
                <option value="flat_total">Flat Interest (% total)</option>
              </SelectField>
              <InputField
                label="Default Interest Rate (%)"
                type="number"
                step="0.5"
                value={groupForm.defaultInterestRate}
                onChange={(e) =>
                  setGroupForm({ ...groupForm, defaultInterestRate: e.target.value })
                }
              />
              <InputField
                label="Default Loan Tenure (Months)"
                type="number"
                value={groupForm.defaultTenureMonths}
                onChange={(e) =>
                  setGroupForm({ ...groupForm, defaultTenureMonths: e.target.value })
                }
              />
              <SelectField
                label="Default Installment Frequency"
                value={groupForm.defaultInstallmentFrequency}
                onChange={(e) =>
                  setGroupForm({ ...groupForm, defaultInstallmentFrequency: e.target.value })
                }
              >
                <option value="Monthly">Monthly</option>
                <option value="Weekly">Weekly</option>
              </SelectField>
            </div>

            <div className="flex justify-end">
              <Button type="submit">
                <Save className="w-4 h-4" /> Save Group Settings
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* User Management (Leader Only) */}
      {isLeader && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">User Management</h3>
              <p className="text-xs text-slate-500">
                Manage Group Leader, SHG Member & NGO Supervisor login access
              </p>
            </div>
            <Button size="sm" onClick={() => setUserModalOpen(true)}>
              <UserPlus className="w-4 h-4" /> Add User
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Name</th>
                  <th className="px-3 py-2.5">Username / Email</th>
                  <th className="px-3 py-2.5">Role</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{u.name}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">
                      {u.username} • {u.email}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge variant="green" className="capitalize">
                        {u.role}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge variant={u.status === 'active' ? 'green' : 'red'}>
                        {u.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {u.id !== currentUser?.id && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => toggleUserStatus(u.id)}
                        >
                          {u.status === 'active' ? 'Deactivate' : 'Activate'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Password Change & Database / Demo Data */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="flex items-center gap-2 mb-4">
            <KeyRound className="w-5 h-5 text-[#198754]" />
            <h3 className="text-base font-bold text-slate-900">Change Password</h3>
          </div>
          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            <InputField
              label="Current Password"
              type="password"
              required
              value={pwdForm.current}
              onChange={(e) => setPwdForm({ ...pwdForm, current: e.target.value })}
            />
            <InputField
              label="New Password (min 6 chars)"
              type="password"
              required
              value={pwdForm.next}
              onChange={(e) => setPwdForm({ ...pwdForm, next: e.target.value })}
            />
            <InputField
              label="Confirm New Password"
              type="password"
              required
              value={pwdForm.confirm}
              onChange={(e) => setPwdForm({ ...pwdForm, confirm: e.target.value })}
            />
            <Button type="submit" variant="secondary">
              Update Password
            </Button>
          </form>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              {firebaseActive ? (
                <Cloud className="w-5 h-5 text-[#198754]" />
              ) : (
                <Database className="w-5 h-5 text-slate-600" />
              )}
              <h3 className="text-base font-bold text-slate-900">
                Database Storage & Demo Data
              </h3>
            </div>
            <Badge variant={firebaseActive ? 'green' : 'default'}>
              {firebaseActive ? 'Firebase Connected' : 'LocalStorage Mode'}
            </Badge>
          </div>

          <p className="text-xs text-slate-600 mb-4">
            {firebaseActive
              ? 'Records are synced with your configured Firebase project.'
              : 'No Firebase credentials configured. All data is persistently stored in your browser localStorage.'}
          </p>

          {canEdit && (
            <div className="flex flex-wrap gap-2 mb-5 pb-4 border-b border-slate-100">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setConfirmResetDemo(true)}
              >
                <RotateCcw className="w-4 h-4" /> Reset Demo Data
              </Button>
              {isDemoMode && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-rose-600"
                  onClick={() => setConfirmClearDemo(true)}
                >
                  <Trash2 className="w-4 h-4" /> Clear Demo Data (Start Fresh)
                </Button>
              )}
            </div>
          )}

          {isLeader && (
            <form onSubmit={handleConnectFirebase} className="space-y-2.5">
              <p className="text-xs font-bold text-slate-700">
                Optional: Connect Cloud Firestore & Firebase Storage
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="API Key"
                  value={fbForm.apiKey}
                  onChange={(e) => setFbForm({ ...fbForm, apiKey: e.target.value })}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Project ID"
                  value={fbForm.projectId}
                  onChange={(e) => setFbForm({ ...fbForm, projectId: e.target.value })}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Auth Domain"
                  value={fbForm.authDomain}
                  onChange={(e) => setFbForm({ ...fbForm, authDomain: e.target.value })}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Storage Bucket"
                  value={fbForm.storageBucket}
                  onChange={(e) => setFbForm({ ...fbForm, storageBucket: e.target.value })}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" size="sm" variant="secondary">
                  Save & Sync to Firebase
                </Button>
                {firebaseActive && (
                  <Button type="button" size="sm" variant="ghost" onClick={disconnectFirebase}>
                    Disconnect
                  </Button>
                )}
              </div>
            </form>
          )}
        </Card>
      </div>

      {/* Add User Modal */}
      <Modal
        isOpen={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title="Create New User Account"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateUser} className="space-y-3.5">
          <InputField
            label="Full Name"
            required
            value={newUserForm.name}
            onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
          />
          <InputField
            label="Username"
            required
            value={newUserForm.username}
            onChange={(e) => setNewUserForm({ ...newUserForm, username: e.target.value })}
          />
          <InputField
            label="Email"
            type="email"
            required
            value={newUserForm.email}
            onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
          />
          <InputField
            label="Initial Password"
            type="password"
            required
            value={newUserForm.password}
            onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
          />
          <SelectField
            label="Role"
            value={newUserForm.role}
            onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })}
          >
            <option value="member">SHG Member</option>
            <option value="supervisor">NGO Supervisor</option>
            <option value="leader">Group Leader (Sanchalika)</option>
          </SelectField>
          {newUserForm.role === 'member' && (
            <SelectField
              label="Link to SHG Member Profile"
              value={newUserForm.memberId}
              onChange={(e) => setNewUserForm({ ...newUserForm, memberId: e.target.value })}
            >
              <option value="">-- Select Member --</option>
              {db.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.memberCode})
                </option>
              ))}
            </SelectField>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setUserModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create User</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmResetDemo}
        onClose={() => setConfirmResetDemo(false)}
        onConfirm={resetDemoData}
        title="Reset Demo Data"
        message="Restore Mahila Shakti Self-Help Group sample data (10 members, ₹100/month savings, sample loans & meetings)? Current local edits will be replaced."
        confirmText="Reset Demo"
        danger={false}
      />

      <ConfirmDialog
        isOpen={confirmClearDemo}
        onClose={() => setConfirmClearDemo(false)}
        onConfirm={clearDemoKeepGroup}
        title="Clear Demo Data & Start Fresh"
        message="This will remove all sample demo members, savings, loans, meetings, and ledger records while keeping your group settings and leader login."
        confirmText="Clear Demo Data"
        danger
      />
    </div>
  );
}
