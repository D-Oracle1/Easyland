'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Image as ImageIcon,
  Video,
  Upload,
  Loader2,
  Trash2,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  Pencil,
  X,
  Film,
  Camera,
  ArrowDownUp,
  ArrowUpToLine,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { api, getImageUrl } from '@/lib/api';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/dashboard/page-header';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type GalleryItemType = 'PHOTO' | 'VIDEO';

interface GalleryItem {
  id: string;
  title?: string;
  description?: string;
  type: GalleryItemType;
  url: string;
  thumbnailUrl?: string;
  order: number;
  isPublished: boolean;
  createdAt: string;
}

type SortMode = 'newest' | 'oldest' | 'photos' | 'videos';

const SORT_OPTIONS: { id: SortMode; label: string; hint: string }[] = [
  { id: 'newest', label: 'Newest first', hint: 'Latest uploads at the top' },
  { id: 'oldest', label: 'Oldest first', hint: 'Earliest uploads at the top' },
  { id: 'photos', label: 'Photos first', hint: 'Then videos, newest first' },
  { id: 'videos', label: 'Videos first', hint: 'Then photos, newest first' },
];

const uploadedAt = (i: GalleryItem) => new Date(i.createdAt).getTime();
const SORTERS: Record<SortMode, (a: GalleryItem, b: GalleryItem) => number> = {
  newest: (a, b) => uploadedAt(b) - uploadedAt(a),
  oldest: (a, b) => uploadedAt(a) - uploadedAt(b),
  photos: (a, b) => (a.type === b.type ? uploadedAt(b) - uploadedAt(a) : a.type === 'PHOTO' ? -1 : 1),
  videos: (a, b) => (a.type === b.type ? uploadedAt(b) - uploadedAt(a) : a.type === 'VIDEO' ? -1 : 1),
};

/** The admin list is paginated server-side; ask for everything. */
const ALL_ITEMS_LIMIT = 1000;

const unwrapList = (res: any): GalleryItem[] => {
  const data = res?.data !== undefined ? res.data : res;
  return Array.isArray(data) ? data : data?.items || [];
};

const FILTER_TABS = [
  { id: 'ALL', label: 'All', icon: ImageIcon },
  { id: 'PHOTO', label: 'Photos', icon: Camera },
  { id: 'VIDEO', label: 'Videos', icon: Film },
];

export default function GalleryAdminPage() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'ALL' | GalleryItemType>('ALL');
  const [uploading, setUploading] = useState(false);
  const [editingItem, setEditingItem] = useState<GalleryItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const typeParam = filter !== 'ALL' ? `&type=${filter}` : '';
      // Was capped at the API's default page of 50, which hid older items
      // (and anything appended at the end) from this page entirely.
      const res = await api.get<any>(`/gallery?limit=${ALL_ITEMS_LIMIT}${typeParam}`);
      setItems(unwrapList(res));
    } catch {
      toast.error('Failed to load gallery items');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleUpload = async (type: GalleryItemType) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = type === 'PHOTO' ? 'image/*' : 'video/mp4,video/webm,video/quicktime';
    input.onchange = async (e: any) => {
      const files: File[] = Array.from(e.target.files || []);
      if (!files.length) return;

      setUploading(true);
      try {
        const endpoint = type === 'PHOTO' ? '/upload/gallery-images' : '/upload/gallery-videos';
        const fieldName = type === 'PHOTO' ? 'images' : 'videos';
        const label = type === 'PHOTO' ? 'photo' : 'video';

        // Each file on its own: one bad file no longer stops the rest, and
        // the admin sees exactly which file failed and why.
        const failures: string[] = [];
        let saved = 0;
        // last-selected first, so the batch keeps its order at the top
        for (const file of [...files].reverse()) {
          try {
            if (/\.(heic|heif)$/i.test(file.name) || /image\/hei[cf]/i.test(file.type)) {
              throw new Error('iPhone HEIC photos are not supported — choose JPG, or set Camera › Formats to "Most Compatible"');
            }
            const [url] = await api.uploadFiles(endpoint, [file], fieldName);
            await api.post('/gallery', { type, url, title: '', isPublished: true });
            saved++;
          } catch (err: any) {
            failures.push(`${file.name}: ${err?.message || 'upload failed'}`);
          }
        }

        if (saved) {
          toast.success(`${saved} ${label}${saved > 1 ? 's' : ''} uploaded — now at the top of the gallery`);
          fetchItems();
        }
        for (const f of failures) toast.error(`Couldn't upload ${f}`, { duration: 10000 });
      } finally {
        setUploading(false);
      }
    };
    input.click();
  };

  const handleTogglePublish = async (item: GalleryItem) => {
    try {
      await api.patch(`/gallery/${item.id}/toggle-publish`);
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, isPublished: !i.isPublished } : i)),
      );
      toast.success(item.isPublished ? 'Item unpublished' : 'Item published');
    } catch {
      toast.error('Failed to update publish status');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this gallery item?')) return;
    try {
      await api.delete(`/gallery/${id}`);
      setItems((prev) => prev.filter((i) => i.id !== id));
      toast.success('Item deleted');
    } catch {
      toast.error('Failed to delete item');
    }
  };

  const [sorting, setSorting] = useState(false);

  /** Every item (photos and videos) in its current display order. */
  const loadAll = async () =>
    unwrapList(await api.get<any>(`/gallery?limit=${ALL_ITEMS_LIMIT}`));

  /** Save a full display order — this is exactly what the public gallery shows. */
  const saveOrder = (ordered: GalleryItem[]) =>
    api.put('/gallery/reorder', ordered.map((item, i) => ({ id: item.id, order: i })));

  const handleSort = async (mode: SortMode) => {
    const option = SORT_OPTIONS.find((o) => o.id === mode)!;
    setSorting(true);
    try {
      const all = await loadAll();
      await saveOrder([...all].sort(SORTERS[mode]));
      toast.success(`Gallery sorted: ${option.label}. The public gallery now shows this order.`);
      await fetchItems();
    } catch {
      toast.error('Failed to sort the gallery');
    } finally {
      setSorting(false);
    }
  };

  const handleMoveToTop = async (item: GalleryItem) => {
    try {
      const all = await loadAll();
      await saveOrder([item, ...all.filter((i) => i.id !== item.id)]);
      setItems((prev) => [item, ...prev.filter((i) => i.id !== item.id)]);
      toast.success('Moved to the top of the gallery');
    } catch {
      toast.error('Failed to move item');
      fetchItems();
    }
  };

  const handleReorder = async (id: string, direction: 'up' | 'down') => {
    const idx = items.findIndex((i) => i.id === id);
    if (idx < 0) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= items.length) return;
    const neighbourId = items[swapIdx].id;

    const updated = [...items];
    [updated[idx], updated[swapIdx]] = [updated[swapIdx], updated[idx]];
    setItems(updated);

    try {
      // Swap within the FULL list: renumbering only the visible (filtered)
      // items used to clash with the positions of the other type.
      const all = await loadAll();
      const a = all.findIndex((i) => i.id === id);
      const b = all.findIndex((i) => i.id === neighbourId);
      if (a < 0 || b < 0) throw new Error('item missing');
      [all[a], all[b]] = [all[b], all[a]];
      await saveOrder(all);
    } catch {
      toast.error('Failed to reorder');
      fetchItems();
    }
  };

  const openEdit = (item: GalleryItem) => {
    setEditingItem(item);
    setEditTitle(item.title || '');
    setEditDescription(item.description || '');
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;
    try {
      await api.put(`/gallery/${editingItem.id}`, {
        title: editTitle,
        description: editDescription,
      });
      setItems((prev) =>
        prev.map((i) =>
          i.id === editingItem.id ? { ...i, title: editTitle, description: editDescription } : i,
        ),
      );
      setEditingItem(null);
      toast.success('Item updated');
    } catch {
      toast.error('Failed to update item');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader title={"Gallery Management"} description={"Manage photos and videos for the public gallery"} />
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => handleUpload('PHOTO')} disabled={uploading}>
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <Camera className="w-4 h-4 mr-2" />
            )}
            Upload Photos
          </Button>
          <Button onClick={() => handleUpload('VIDEO')} variant="outline" disabled={uploading}>
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <Film className="w-4 h-4 mr-2" />
            )}
            Upload Videos
          </Button>
        </div>
      </div>

      {/* Filter tabs + sort */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTER_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <Button
              key={tab.id}
              variant={filter === tab.id ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter(tab.id as any)}
            >
              <Icon className="w-4 h-4 mr-1" />
              {tab.label}
              {tab.id === 'ALL' && <Badge variant="secondary" className="ml-2">{items.length}</Badge>}
            </Button>
          );
        })}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="ml-auto" disabled={sorting || loading}>
              {sorting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <ArrowDownUp className="w-4 h-4 mr-1" />}
              Sort gallery
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel>Display order on the website</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {SORT_OPTIONS.map((o) => (
              <DropdownMenuItem key={o.id} onClick={() => handleSort(o.id)} className="flex flex-col items-start gap-0">
                <span className="font-medium">{o.label}</span>
                <span className="text-xs text-muted-foreground">{o.hint}</span>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <p className="px-2 py-1.5 text-xs text-muted-foreground">
              Fine-tune afterwards with the arrows or &ldquo;move to top&rdquo; on each item.
            </p>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Gallery grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-20 text-center">
            <ImageIcon className="w-12 h-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No gallery items yet</h3>
            <p className="text-muted-foreground mb-4">Upload photos or videos to get started</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((item, idx) => (
            <Card
              key={item.id}
              className={cn(
                'overflow-hidden group relative',
                !item.isPublished && 'opacity-60',
              )}
            >
              <div className="aspect-square relative bg-muted">
                {item.type === 'PHOTO' ? (
                  <img
                    src={getImageUrl(item.url)}
                    alt={item.title || 'Gallery photo'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gray-900">
                    <video
                      src={getImageUrl(item.url)}
                      className="w-full h-full object-cover"
                      muted
                      preload="metadata"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-12 h-12 rounded-full bg-black/50 flex items-center justify-center">
                        <Video className="w-6 h-6 text-white" />
                      </div>
                    </div>
                  </div>
                )}

                {/* Overlay actions */}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                  {idx > 0 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-white hover:bg-white/20"
                      title="Move to top"
                      aria-label="Move to top"
                      onClick={() => handleMoveToTop(item)}
                    >
                      <ArrowUpToLine className="w-4 h-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-white hover:bg-white/20"
                    onClick={() => openEdit(item)}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-white hover:bg-white/20"
                    onClick={() => handleTogglePublish(item)}
                  >
                    {item.isPublished ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-red-400 hover:bg-white/20"
                    onClick={() => handleDelete(item.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>

                {/* Badges */}
                <div className="absolute top-2 left-2 flex gap-1">
                  <Badge variant={item.type === 'PHOTO' ? 'default' : 'secondary'} className="text-xs">
                    {item.type === 'PHOTO' ? <Camera className="w-3 h-3 mr-1" /> : <Film className="w-3 h-3 mr-1" />}
                    {item.type}
                  </Badge>
                  {!item.isPublished && (
                    <Badge variant="outline" className="text-xs bg-yellow-500/80 text-white border-0">
                      Draft
                    </Badge>
                  )}
                </div>
              </div>

              <CardContent className="p-3">
                <div className="flex items-center justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">
                      {item.title || 'Untitled'}
                    </p>
                    {item.description && (
                      <p className="text-xs text-muted-foreground truncate">{item.description}</p>
                    )}
                  </div>
                  <div className="flex flex-col ml-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      disabled={idx === 0}
                      onClick={() => handleReorder(item.id, 'up')}
                    >
                      <ChevronUp className="w-3 h-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      disabled={idx === items.length - 1}
                      onClick={() => handleReorder(item.id, 'down')}
                    >
                      <ChevronDown className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Edit modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center" onClick={() => setEditingItem(null)}>
          <div className="bg-background rounded-lg shadow-lg w-full max-w-md mx-4 p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Edit Gallery Item</h3>
              <Button variant="ghost" size="icon" onClick={() => setEditingItem(null)}>
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Title</label>
                <Input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Enter title"
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Description</label>
                <Textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Enter description"
                  rows={3}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditingItem(null)}>
                  Cancel
                </Button>
                <Button onClick={handleSaveEdit}>Save</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
