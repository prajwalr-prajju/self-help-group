import React, { useMemo, useState } from 'react';
import {
  FolderOpen,
  Upload,
  Eye,
  Download,
  Trash2,
  FileText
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
import { formatDate } from '../utils/formatters';

const DOC_CATEGORIES = [
  'Member documents',
  'Loan application documents',
  'Meeting records',
  'Payment receipts',
  'Group registration documents'
];

export default function DocumentsPage() {
  const {
    db,
    currentUser,
    isMember,
    canEdit,
    uploadDocument,
    deleteDocument
  } = useApp();

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    title: '',
    category: DOC_CATEGORIES[0],
    memberId: '',
    notes: '',
    file: null
  });

  const visibleDocuments = useMemo(() => {
    return db.documents
      .filter((doc) => {
        if (isMember) {
          const allowedGroupCats = ['Group registration documents', 'Meeting records'];
          if (doc.memberId !== currentUser?.memberId && !allowedGroupCats.includes(doc.category)) {
            return false;
          }
        }
        if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false;
        return true;
      })
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }, [db.documents, isMember, currentUser, categoryFilter]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!form.file) return;
    const res = await uploadDocument(form);
    if (res) {
      setUploadOpen(false);
      setForm({
        title: '',
        category: DOC_CATEGORIES[0],
        memberId: '',
        notes: '',
        file: null
      });
    }
  };

  const handleDownload = (doc) => {
    const a = document.createElement('a');
    a.href = doc.dataUrl;
    a.download = doc.fileName || `${doc.title}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const decodeTextDataUrl = (url) => {
    try {
      if (String(url).startsWith('data:text/plain')) {
        const idx = url.indexOf(',');
        return decodeURIComponent(url.slice(idx + 1));
      }
    } catch {
      // ignore
    }
    return null;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Document Management"
        subtitle="Securely store and organize member KYC, loan applications, meeting minutes, receipts & registration papers"
        actions={
          canEdit && (
            <Button onClick={() => setUploadOpen(true)}>
              <Upload className="w-4 h-4" /> Upload Document
            </Button>
          )
        }
      />

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={categoryFilter === 'all' ? 'primary' : 'outline'}
          onClick={() => setCategoryFilter('all')}
        >
          All Documents
        </Button>
        {DOC_CATEGORIES.map((cat) => (
          <Button
            key={cat}
            size="sm"
            variant={categoryFilter === cat ? 'primary' : 'outline'}
            onClick={() => setCategoryFilter(cat)}
          >
            {cat}
          </Button>
        ))}
      </div>

      {/* Document Grid */}
      {visibleDocuments.length === 0 ? (
        <Card>
          <EmptyState
            icon={FolderOpen}
            title="No documents in this category"
            description="Upload member documents, loan applications, or registration certificates."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleDocuments.map((doc) => (
            <Card key={doc.id} className="flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="p-2.5 rounded-xl bg-[#E8F5E9] text-[#14532D]">
                    <FileText className="w-5 h-5" />
                  </div>
                  <Badge variant="green">{doc.category}</Badge>
                </div>
                <h3 className="text-sm font-bold text-slate-900 mt-3">{doc.title}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {doc.memberName} • {formatDate(doc.createdAt)}
                </p>
                {doc.notes && (
                  <p className="text-xs text-slate-600 mt-2 bg-slate-50 p-2 rounded-lg">
                    {doc.notes}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <span className="text-[11px] text-slate-400 truncate max-w-[120px]">
                  {doc.fileName}
                </span>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setPreviewDoc(doc)}>
                    <Eye className="w-4 h-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDownload(doc)}>
                    <Download className="w-4 h-4" />
                  </Button>
                  {canEdit && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-600"
                      onClick={() => setDeleteTarget(doc)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      <Modal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload SHG Document"
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <InputField
            label="Document Title"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Kavitha Aadhaar Copy / Registration Cert"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {DOC_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SelectField>

            <SelectField
              label="Linked Member (Optional)"
              value={form.memberId}
              onChange={(e) => setForm({ ...form, memberId: e.target.value })}
            >
              <option value="">Group Level Document</option>
              {db.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.memberCode})
                </option>
              ))}
            </SelectField>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Select File (Image, PDF, or Text) <span className="text-rose-500">*</span>
            </label>
            <input
              type="file"
              required
              onChange={(e) => setForm({ ...form, file: e.target.files?.[0] || null })}
              className="w-full text-xs text-slate-600 border border-slate-300 rounded-lg p-2"
            />
          </div>

          <InputField
            label="Notes (Optional)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Document description"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Upload</Button>
          </div>
        </form>
      </Modal>

      {/* Preview Modal */}
      <Modal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.title || 'Document Preview'}
        maxWidth="max-w-2xl"
      >
        {previewDoc && (
          <div className="space-y-4">
            {previewDoc.fileType?.startsWith('image/') ? (
              <img
                src={previewDoc.dataUrl}
                alt={previewDoc.title}
                className="max-h-[60vh] mx-auto rounded-lg border"
              />
            ) : previewDoc.fileType === 'application/pdf' ? (
              <iframe
                src={previewDoc.dataUrl}
                title={previewDoc.title}
                className="w-full h-[60vh] rounded-lg border"
              />
            ) : decodeTextDataUrl(previewDoc.dataUrl) ? (
              <pre className="p-4 bg-slate-50 border rounded-xl text-xs whitespace-pre-wrap font-mono">
                {decodeTextDataUrl(previewDoc.dataUrl)}
              </pre>
            ) : (
              <p className="text-sm text-slate-600">
                Preview not available for this file type. Use the Download button below.
              </p>
            )}
            <div className="flex justify-end">
              <Button onClick={() => handleDownload(previewDoc)}>
                <Download className="w-4 h-4" /> Download File
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteDocument(deleteTarget.id)}
        title="Delete Document"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmText="Delete"
        danger
      />
    </div>
  );
}
