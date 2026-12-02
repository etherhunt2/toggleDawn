'use client'

import React, { useMemo, useState } from 'react'
import {
  CheckCircle2,
  CloudUpload,
  Copy,
  Database,
  ExternalLink,
  Eye,
  FileText,
  Film,
  HardDrive,
  Image as ImageIcon,
  Music,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react'
import { B2FileUploader, type B2UploadCompletePayload } from '@/components/Media/B2FileUploader'
import { getB2SignedUrl, isB2Media, useResolvedMediaUrl } from '@/utilities/b2Media'

export interface MediaVaultItem {
  id: number | string
  alt?: string | null
  filename: string
  mimeType?: string | null
  filesize?: number | null
  src?: string | null
  url?: string | null
  b2Key?: string | null
  b2Folder?: 'uploads' | 'extra' | null
  storageProvider?: 'backblaze' | 'local' | null
  updatedAt?: string
}

interface MediaVaultClientProps {
  initialItems: MediaVaultItem[]
  b2Status: {
    configured: boolean
    bucket: string
    region: string
    endpoint: string
  }
}

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function classifyKind(mime?: string | null, filename?: string | null): 'image' | 'pdf' | 'media' | 'doc' {
  const m = (mime || '').toLowerCase()
  const f = (filename || '').toLowerCase()
  if (m.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg|avif)$/.test(f)) return 'image'
  if (m === 'application/pdf' || f.endsWith('.pdf')) return 'pdf'
  if (m.startsWith('video/') || m.startsWith('audio/')) return 'media'
  return 'doc'
}

const VaultItemThumbnail: React.FC<{ item: MediaVaultItem }> = ({ item }) => {
  const kind = classifyKind(item.mimeType, item.filename)
  const { resolvedUrl, isLoading } = useResolvedMediaUrl(
    kind === 'image' ? item : null,
    item.b2Folder === 'extra' ? 'extra' : 'uploads',
  )

  if (kind === 'image') {
    if (isLoading) {
      return <div className="w-full h-36 rounded-lg animate-pulse bg-slate-200 dark:bg-white/10" />
    }
    if (resolvedUrl) {
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resolvedUrl}
          alt={item.alt || item.filename}
          className="w-full h-36 object-cover rounded-lg border border-slate-200 dark:border-white/10"
          loading="lazy"
        />
      )
    }
  }

  return (
    <div className="w-full h-36 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-black/40 flex flex-col items-center justify-center gap-1.5 px-3 text-center">
      {kind === 'pdf' ? (
        <FileText className="w-8 h-8 text-rose-600 dark:text-rose-400" />
      ) : item.mimeType?.startsWith('video/') ? (
        <Film className="w-8 h-8 text-purple-600 dark:text-purple-400" />
      ) : item.mimeType?.startsWith('audio/') ? (
        <Music className="w-8 h-8 text-amber-600 dark:text-amber-400" />
      ) : (
        <ImageIcon className="w-8 h-8 text-sky-600 dark:text-[#00f0ff]" />
      )}
      <span className="font-data text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-wider">
        {kind === 'pdf' ? 'PDF Document' : item.mimeType || 'File'}
      </span>
    </div>
  )
}

export const MediaVaultClient: React.FC<MediaVaultClientProps> = ({
  initialItems,
  b2Status,
}) => {
  const [items, setItems] = useState<MediaVaultItem[]>(initialItems)
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | 'image' | 'pdf' | 'media' | 'doc'>('all')
  const [folderMode, setFolderMode] = useState<'auto' | 'uploads' | 'extra'>('auto')
  const [altInput, setAltInput] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | number | null>(null)

  // Modal preview state
  const [previewItem, setPreviewItem] = useState<MediaVaultItem | null>(null)
  const [previewSignedUrl, setPreviewSignedUrl] = useState<string | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3500)
  }

  const refreshList = async () => {
    setRefreshing(true)
    try {
      const res = await fetch('/api/media?limit=100&sort=-updatedAt', { credentials: 'include' })
      if (!res.ok) return
      const json = await res.json()
      const mapped: MediaVaultItem[] = (json.docs || []).map(
        (doc: {
          id: number | string
          alt?: string | null
          b2Filename?: string | null
          filename?: string | null
          b2MimeType?: string | null
          mimeType?: string | null
          b2Size?: number | null
          filesize?: number | null
          src?: string | null
          url?: string | null
          b2Key?: string | null
          b2Folder?: 'uploads' | 'extra' | null
          storageProvider?: 'backblaze' | 'local' | null
          updatedAt?: string
        }) => ({
        id: doc.id,
        alt: doc.alt ?? null,
        filename: doc.b2Filename || doc.filename || `media-${doc.id}`,
        mimeType: doc.b2MimeType || doc.mimeType || null,
        filesize: doc.b2Size ?? doc.filesize ?? null,
        src: doc.src ?? doc.url ?? null,
        url: doc.url ?? null,
        b2Key: doc.b2Key ?? null,
        b2Folder: doc.b2Folder ?? null,
        storageProvider: doc.storageProvider ?? (doc.b2Key ? 'backblaze' : 'local'),
        updatedAt: doc.updatedAt,
      }))
      setItems(mapped)
    } finally {
      setRefreshing(false)
    }
  }

  const handleUploadComplete = (uploaded: B2UploadCompletePayload) => {
    const newItem: MediaVaultItem = {
      id: uploaded.mediaId ?? `b2-${Date.now()}`,
      alt: altInput.trim() || uploaded.filename,
      filename: uploaded.filename,
      mimeType: uploaded.mimeType,
      filesize: uploaded.filesize,
      src: uploaded.src,
      url: (uploaded.doc?.url as string) || uploaded.signedUrl,
      b2Key: uploaded.b2Key,
      b2Folder: uploaded.folder || 'uploads',
      storageProvider: 'backblaze',
      updatedAt: new Date().toISOString(),
    }
    setItems((prev) => [newItem, ...prev.filter((i) => i.id !== newItem.id)])
    setAltInput('')
    showToast(`Uploaded ${uploaded.filename} and saved src path to database.`)
  }

  const resolveItemUrl = async (item: MediaVaultItem): Promise<string> => {
    if (!isB2Media(item)) {
      return item.src || item.url || ''
    }
    const folder =
      item.b2Folder === 'extra' || classifyKind(item.mimeType, item.filename) !== 'image'
        ? 'extra'
        : 'uploads'
    return getB2SignedUrl(item.b2Key || item.src || item.url || '', {
      folder,
      mediaId: item.id,
    })
  }

  const handleOpenPreview = async (item: MediaVaultItem) => {
    setPreviewItem(item)
    setPreviewSignedUrl(null)
    setLoadingPreview(true)
    try {
      const signed = await resolveItemUrl(item)
      setPreviewSignedUrl(signed)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to fetch signed URL')
    } finally {
      setLoadingPreview(false)
    }
  }

  const handleOpenNewTab = async (item: MediaVaultItem) => {
    try {
      const signed = await resolveItemUrl(item)
      if (signed) window.open(signed, '_blank', 'noopener,noreferrer')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to fetch signed URL')
    }
  }

  const handleCopySrc = async (item: MediaVaultItem) => {
    const value = item.src || item.b2Key || item.url || ''
    if (!value) return
    await navigator.clipboard.writeText(value).catch(() => {})
    showToast('Copied DB src path to clipboard.')
  }

  const handleDelete = async (item: MediaVaultItem) => {
    if (!confirm(`Delete "${item.filename}" from storage and database?`)) return
    setDeletingId(item.id)
    try {
      const res = await fetch('/api/media/delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          mediaId: typeof item.id === 'number' || /^\d+$/.test(String(item.id)) ? item.id : undefined,
          key: item.b2Key || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete media')
      }
      setItems((prev) => prev.filter((x) => x.id !== item.id))
      if (previewItem?.id === item.id) setPreviewItem(null)
      showToast(`Deleted "${item.filename}".`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete media')
    } finally {
      setDeletingId(null)
    }
  }

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return items.filter((item) => {
      const kind = classifyKind(item.mimeType, item.filename)
      if (typeFilter !== 'all' && kind !== typeFilter) return false
      if (!q) return true
      return (
        item.filename.toLowerCase().includes(q) ||
        (item.alt || '').toLowerCase().includes(q) ||
        (item.src || '').toLowerCase().includes(q) ||
        (item.b2Key || '').toLowerCase().includes(q)
      )
    })
  }, [items, searchQuery, typeFilter])

  const b2Count = useMemo(
    () => items.filter((i) => isB2Media(i)).length,
    [items],
  )

  return (
    <div className="hud-bg min-h-screen pb-32 sm:pb-36 text-slate-900 dark:text-slate-100 font-body">
      <div className="scanline-overlay pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Header Card */}
        <div className="rounded-2xl p-5 sm:p-6 bg-white/95 dark:bg-[#060e1a]/95 border border-slate-200 dark:border-[rgba(0,240,255,0.25)] shadow-sm dark:shadow-[0_10px_30px_rgba(0,0,0,0.6)]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="font-hud text-[10px] tracking-[3px] text-sky-700 dark:text-[#00f0ff]/80 uppercase flex items-center gap-1.5 mb-1">
                <CloudUpload className="w-3.5 h-3.5" />
                BACKBLAZE B2 // S3 MEDIA & FILES VAULT
              </span>
              <h1 className="font-hud text-xl sm:text-2xl font-bold tracking-wider text-slate-900 dark:text-white">
                MEDIA & FILES MANAGEMENT
              </h1>
              <p className="font-data text-xs text-slate-600 dark:text-slate-400 mt-1">
                Upload images (<code className="text-sky-700 dark:text-[#00f0ff]">uploads/</code>) &
                files (<code className="text-sky-700 dark:text-[#00f0ff]">extra/</code>) using
                Backblaze S3 signed URLs, store DB <code className="text-sky-700 dark:text-[#00f0ff]">src</code> paths, and stream via pre-signed URLs.
              </p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <div className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 text-xs font-data">
                <div className="text-[10px] text-slate-500 uppercase">Total Assets</div>
                <div className="text-base font-bold text-slate-900 dark:text-white">
                  {items.length}{' '}
                  <span className="text-xs font-normal text-sky-700 dark:text-[#00f0ff]">
                    ({b2Count} B2)
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={refreshList}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-700 dark:bg-[#00f0ff]/10 dark:hover:bg-[#00f0ff]/20 dark:border-[#00f0ff]/35 dark:text-[#00f0ff] font-hud text-xs tracking-wider cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                REFRESH
              </button>
            </div>
          </div>

          {/* Connection Status Strip */}
          <div
            className={`mt-4 px-3.5 py-2.5 rounded-xl border text-xs font-data flex items-center justify-between flex-wrap gap-2 ${
              b2Status.configured
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-500/30 dark:text-emerald-300'
                : 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/30 dark:border-amber-500/40 dark:text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {b2Status.configured ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0" />
              )}
              <span>
                {b2Status.configured
                  ? `Connected to Backblaze B2 bucket "${b2Status.bucket}" (${b2Status.region}) via ${b2Status.endpoint}`
                  : 'Backblaze B2 credentials are not set in .env yet (BACKBLAZE_ACCESS_KEY & BACKBLAZE_SECRET_KEY). Add them to upload & fetch signed URLs.'}
              </span>
            </div>
          </div>
        </div>

        {/* Toast Banner */}
        {toast && (
          <div className="px-4 py-2.5 rounded-xl bg-sky-50 dark:bg-[#00f0ff]/15 border border-sky-300 dark:border-[#00f0ff]/35 text-xs font-data text-sky-800 dark:text-[#00f0ff]">
            {toast}
          </div>
        )}

        {/* Signed-URL Upload Section */}
        <div className="rounded-2xl p-5 sm:p-6 bg-white/95 dark:bg-[#060e1a]/90 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="b2-vault-alt"
                className="block text-xs font-hud uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 font-semibold"
              >
                Alt / Description (Optional)
              </label>
              <input
                id="b2-vault-alt"
                type="text"
                value={altInput}
                onChange={(e) => setAltInput(e.target.value)}
                placeholder="Describe uploaded image or document..."
                className="hud-input w-full rounded-lg px-3 py-2 text-xs font-data"
              />
            </div>

            <div>
              <label
                htmlFor="b2-vault-folder"
                className="block text-xs font-hud uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 font-semibold"
              >
                Target Bucket Folder
              </label>
              <select
                id="b2-vault-folder"
                value={folderMode}
                onChange={(e) => setFolderMode(e.target.value as 'auto' | 'uploads' | 'extra')}
                className="hud-input w-full rounded-lg px-3 py-2 text-xs font-data"
              >
                <option value="auto">Auto (Images -&gt; uploads/, Other Files -&gt; extra/)</option>
                <option value="uploads">uploads/ (Images)</option>
                <option value="extra">extra/ (PDFs, Docs, Videos, Audio)</option>
              </select>
            </div>
          </div>

          <B2FileUploader
            folder={folderMode === 'auto' ? undefined : folderMode}
            altText={altInput}
            onUploadComplete={handleUploadComplete}
          />
        </div>

        {/* Filters */}
        <div className="rounded-2xl p-4 bg-white/95 dark:bg-black/40 border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by filename, alt text, b2Key, or DB src path..."
              className="hud-input w-full rounded-xl pl-9 pr-3 py-2 text-xs font-data"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(['all', 'image', 'pdf', 'media', 'doc'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 rounded-lg font-hud text-[10px] uppercase tracking-wider cursor-pointer transition-colors ${
                  typeFilter === t
                    ? 'bg-sky-100 text-sky-800 border border-sky-300 dark:bg-[#00f0ff]/20 dark:text-[#00f0ff] dark:border-[#00f0ff]/40 font-bold'
                    : 'bg-slate-100 text-slate-600 border border-slate-200 hover:text-slate-900 dark:bg-white/5 dark:text-slate-400 dark:border-white/10 dark:hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Media Grid */}
        {filteredItems.length === 0 ? (
          <div className="rounded-2xl p-12 text-center bg-white/90 dark:bg-black/30 border border-slate-200 dark:border-white/10">
            <Database className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto mb-2" />
            <p className="font-hud text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300">
              No media files match this filter
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.map((item) => {
              const isRemote = isB2Media(item)
              return (
                <div
                  key={String(item.id)}
                  className="rounded-2xl p-4 bg-white/95 dark:bg-[#060e1a]/90 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                          isRemote
                            ? 'bg-sky-100 text-sky-800 border border-sky-300 dark:bg-[#00f0ff]/15 dark:text-[#00f0ff] dark:border-[#00f0ff]/30'
                            : 'bg-slate-100 text-slate-700 border border-slate-300 dark:bg-white/10 dark:text-slate-300 dark:border-white/15'
                        }`}
                      >
                        {isRemote ? <CloudUpload className="w-3 h-3" /> : <HardDrive className="w-3 h-3" />}
                        {isRemote ? `B2 (${item.b2Folder || 'uploads'})` : 'Local'}
                      </span>

                      <span className="font-data text-[10px] text-slate-500 dark:text-slate-400">
                        {formatBytes(item.filesize)}
                      </span>
                    </div>

                    <VaultItemThumbnail item={item} />

                    <h3 className="font-hud text-xs font-bold text-slate-900 dark:text-slate-100 mt-2.5 truncate">
                      {item.filename}
                    </h3>
                    {item.alt && item.alt !== item.filename && (
                      <p className="font-data text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                        {item.alt}
                      </p>
                    )}
                    {item.src && (
                      <p
                        title={item.src}
                        className="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate mt-1 bg-slate-100 dark:bg-black/40 px-2 py-1 rounded border border-slate-200 dark:border-white/5"
                      >
                        src: {item.src}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 pt-2 border-t border-slate-200 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => handleOpenPreview(item)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-data font-medium bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 dark:bg-[#00f0ff]/10 dark:hover:bg-[#00f0ff]/20 dark:text-[#00f0ff] dark:border-[#00f0ff]/30 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenNewTab(item)}
                      title="Open via signed URL"
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-300 dark:border-white/10 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopySrc(item)}
                      title="Copy DB src path"
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-300 dark:border-white/10 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      disabled={deletingId === item.id}
                      title="Delete file"
                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/30 dark:hover:bg-rose-900/40 dark:text-rose-400 dark:border-rose-500/30 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Signed-URL Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/85 backdrop-blur-md"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl bg-white dark:bg-[#060e1a] border border-slate-200 dark:border-[#00f0ff]/30 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-hud text-sm font-bold text-slate-900 dark:text-white truncate">
                  {previewItem.filename}
                </h2>
                {previewItem.src && (
                  <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {previewItem.src}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingPreview ? (
              <div className="h-80 rounded-xl animate-pulse bg-slate-200 dark:bg-white/10" />
            ) : previewSignedUrl ? (
              <div className="max-h-[70vh] overflow-auto rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-black/40 p-2 flex items-center justify-center">
                {classifyKind(previewItem.mimeType, previewItem.filename) === 'image' ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewSignedUrl}
                    alt={previewItem.alt || previewItem.filename}
                    className="max-w-full max-h-[65vh] object-contain rounded"
                  />
                ) : classifyKind(previewItem.mimeType, previewItem.filename) === 'pdf' ? (
                  <iframe
                    src={previewSignedUrl}
                    title={previewItem.filename}
                    className="w-full h-[65vh] rounded bg-white"
                  />
                ) : previewItem.mimeType?.startsWith('video/') ? (
                  <video src={previewSignedUrl} controls className="w-full max-h-[65vh] rounded" />
                ) : previewItem.mimeType?.startsWith('audio/') ? (
                  <audio src={previewSignedUrl} controls className="w-full my-8" />
                ) : (
                  <a
                    href={previewSignedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 text-white text-sm font-medium hover:bg-sky-700"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Download / Open File
                  </a>
                )}
              </div>
            ) : (
              <p className="text-sm text-rose-600 dark:text-rose-400">
                Could not generate signed URL for preview.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
