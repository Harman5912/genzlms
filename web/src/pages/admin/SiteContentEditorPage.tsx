import React, { useEffect, useState } from 'react';
import {
  FileText,
  Globe,
  LayoutTemplate,
  Link2,
  Navigation,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  DEFAULT_SITE_CONTENT,
  SiteContentSettings,
  SystemSettings,
  mergeSiteContent,
} from '@genz-lms/shared';
import { useSettings } from '../../contexts/SettingsContext';
import { useToast } from '../../contexts/ToastContext';
import { apiRequest } from '../../lib/api';
import { CustomPageBlocksEditor } from '../../components/admin/CustomPageBlocksEditor';
import { Button, Card, PageHeader } from '../../components/ui/Primitives';

type EditorTab = 'links' | 'navigation' | 'footer' | 'auth' | 'pages';

const TABS: Array<{ id: EditorTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'links', label: 'Links & Contact', icon: Link2 },
  { id: 'navigation', label: 'Header & Nav', icon: Navigation },
  { id: 'footer', label: 'Footer', icon: LayoutTemplate },
  { id: 'auth', label: 'Auth Pages', icon: UserCheck },
  { id: 'pages', label: 'All Learner Pages', icon: FileText },
];

const NAV_LABEL_FIELDS: Array<{ key: keyof SiteContentSettings['navigation']['labels']; label: string }> = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'dailyLearning', label: 'Daily Learning' },
  { key: 'explore', label: 'Explore Topics' },
  { key: 'courses', label: 'Courses' },
  { key: 'learningPaths', label: 'Learning Paths' },
  { key: 'knowledgeGraph', label: 'Knowledge Graph' },
  { key: 'gallery', label: 'Media Gallery' },
  { key: 'myLearning', label: 'My Learning' },
  { key: 'bookmarks', label: 'Bookmarks' },
  { key: 'announcements', label: 'Announcements' },
  { key: 'profile', label: 'Profile' },
];

type BasicPageKey =
  | 'explore'
  | 'courses'
  | 'learningPaths'
  | 'knowledgeGraph'
  | 'gallery'
  | 'myLearning'
  | 'bookmarks'
  | 'announcements'
  | 'profile';

const BASIC_PAGES: Array<{
  key: BasicPageKey;
  title: string;
  hasSearch?: boolean;
  hasEmpty?: boolean;
}> = [
  { key: 'explore', title: 'Explore Topics Page', hasSearch: true, hasEmpty: true },
  { key: 'courses', title: 'Courses Page', hasEmpty: true },
  { key: 'learningPaths', title: 'Learning Paths Page', hasEmpty: true },
  { key: 'knowledgeGraph', title: 'Knowledge Graph Page', hasEmpty: true },
  { key: 'gallery', title: 'Media Gallery Page', hasSearch: true, hasEmpty: true },
  { key: 'myLearning', title: 'My Learning Page', hasEmpty: true },
  { key: 'bookmarks', title: 'Bookmarks Page', hasEmpty: true },
  { key: 'announcements', title: 'Announcements Page', hasEmpty: true },
  { key: 'profile', title: 'Profile Page', hasEmpty: false },
];

function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline,
  type = 'text',
  hint,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  multiline?: boolean;
  type?: string;
  hint?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-[#F1EEF8]/85">{label}</label>
      {multiline ? (
        <textarea
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
        />
      )}
      {hint && <p className="mt-1 text-[11px] text-[#F1EEF8]/50">{hint}</p>}
    </div>
  );
}

export function SiteContentEditorPage() {
  const { siteContent } = useSettings();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<EditorTab>('links');
  const [draft, setDraft] = useState<SiteContentSettings>(() => mergeSiteContent(siteContent));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(mergeSiteContent(siteContent));
  }, [siteContent]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiRequest<{ settings: SystemSettings }>('/admin/settings', {
        method: 'PATCH',
        body: { siteContent: draft },
      });
      pushToast({
        type: 'success',
        title: 'Site content saved',
        description: 'Changes are now live across all pages and links.',
      });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save site content.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetTab = () => {
    setDraft((prev) => ({
      ...prev,
      [tab]: JSON.parse(JSON.stringify(DEFAULT_SITE_CONTENT[tab])),
    }));
    pushToast({
      type: 'info',
      title: 'Section reset to defaults',
      description: 'Click "Save All Changes" to publish the reset values.',
    });
  };

  const addCustomLink = () => {
    setDraft((prev) => ({
      ...prev,
      links: {
        ...prev.links,
        customLinks: [
          ...prev.links.customLinks,
          { id: `link_${Date.now()}`, label: '', url: 'https://' },
        ],
      },
    }));
  };

  const updateCustomLink = (index: number, patch: Partial<{ label: string; url: string }>) => {
    setDraft((prev) => ({
      ...prev,
      links: {
        ...prev.links,
        customLinks: prev.links.customLinks.map((item, idx) =>
          idx === index ? { ...item, ...patch } : item
        ),
      },
    }));
  };

  const removeCustomLink = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      links: {
        ...prev.links,
        customLinks: prev.links.customLinks.filter((_, idx) => idx !== index),
      },
    }));
  };

  const addEcosystemLink = () => {
    setDraft((prev) => ({
      ...prev,
      footer: {
        ...prev.footer,
        ecosystemLinks: [...prev.footer.ecosystemLinks, { label: '', to: '/explore' }],
      },
    }));
  };

  const updateEcosystemLink = (index: number, patch: Partial<{ label: string; to: string }>) => {
    setDraft((prev) => ({
      ...prev,
      footer: {
        ...prev.footer,
        ecosystemLinks: prev.footer.ecosystemLinks.map((item, idx) =>
          idx === index ? { ...item, ...patch } : item
        ),
      },
    }));
  };

  const removeEcosystemLink = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      footer: {
        ...prev.footer,
        ecosystemLinks: prev.footer.ecosystemLinks.filter((_, idx) => idx !== index),
      },
    }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Full Site CMS"
        title="Site Content & Links Editor"
        description="Edit every page heading, description, button label, navigation item, footer text, contact detail, and social/website link across the entire LMS."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleResetTab} disabled={saving}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset Tab
            </Button>
            <Button variant="cyan" size="sm" onClick={handleSave} loading={saving}>
              <Save className="h-3.5 w-3.5" /> Save All Changes
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                active
                  ? 'gz-cyan-cta'
                  : 'border border-white/15 bg-white/[0.05] text-[#F1EEF8]/80 hover:bg-white/[0.1] hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Links & Contact Tab */}
      {tab === 'links' && (
        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <div className="flex items-center gap-2 text-[#1CB5FF]">
              <Globe className="h-4 w-4" />
              <h2 className="font-display text-base font-bold text-[#F8F7FB]">
                Primary Website &amp; Social Links
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Main Website URL"
                type="url"
                value={draft.links.mainWebsiteUrl}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, links: { ...prev.links, mainWebsiteUrl: val } }))
                }
                placeholder="https://nzlms.vercel.app"
              />
              <Field
                label="Main Website Link Label"
                value={draft.links.mainWebsiteLabel}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, links: { ...prev.links, mainWebsiteLabel: val } }))
                }
                placeholder="Visit nzlms.vercel.app"
              />
              <Field
                label="LinkedIn URL"
                type="url"
                value={draft.links.linkedinUrl}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, links: { ...prev.links, linkedinUrl: val } }))
                }
                placeholder="https://www.linkedin.com/company/khul-kar-seekho/posts/"
              />
              <Field
                label="Instagram URL"
                type="url"
                value={draft.links.instagramUrl}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, links: { ...prev.links, instagramUrl: val } }))
                }
                placeholder="https://www.instagram.com/..."
              />
            </div>

            <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-3">
              <Field
                label="Contact Email"
                type="email"
                value={draft.links.email}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, links: { ...prev.links, email: val } }))
                }
              />
              <Field
                label="Contact Phone"
                value={draft.links.phone}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, links: { ...prev.links, phone: val } }))
                }
              />
              <Field
                label="Location"
                value={draft.links.location}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, links: { ...prev.links, location: val } }))
                }
              />
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-[#F8F7FB]">
                  Custom External Links
                </h2>
                <p className="text-xs text-[#F1EEF8]/60">
                  Add extra links (YouTube, Discord, WhatsApp, Docs, etc.) displayed in the footer.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={addCustomLink}>
                <Plus className="h-3.5 w-3.5" /> Add Link
              </Button>
            </div>

            {draft.links.customLinks.length === 0 ? (
              <p className="text-xs text-[#F1EEF8]/50">No custom links added yet.</p>
            ) : (
              <div className="space-y-3">
                {draft.links.customLinks.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="grid items-end gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 sm:grid-cols-[1fr_2fr_auto]"
                  >
                    <Field
                      label="Label"
                      value={item.label}
                      onChange={(val) => updateCustomLink(idx, { label: val })}
                      placeholder="e.g., YouTube Channel"
                    />
                    <Field
                      label="URL"
                      type="url"
                      value={item.url}
                      onChange={(val) => updateCustomLink(idx, { url: val })}
                      placeholder="https://..."
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeCustomLink(idx)}
                      className="text-rose-300 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Navigation & Header Tab */}
      {tab === 'navigation' && (
        <Card className="space-y-5 p-6">
          <h2 className="font-display text-base font-bold text-[#F8F7FB]">
            Header, Search Bar &amp; Sidebar Labels
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Sidebar Tagline"
              value={draft.navigation.sidebarTagline}
              onChange={(val) =>
                setDraft((prev) => ({
                  ...prev,
                  navigation: { ...prev.navigation, sidebarTagline: val },
                }))
              }
            />
            <Field
              label="Header Search Placeholder"
              value={draft.navigation.searchPlaceholder}
              onChange={(val) =>
                setDraft((prev) => ({
                  ...prev,
                  navigation: { ...prev.navigation, searchPlaceholder: val },
                }))
              }
            />
            <Field
              label="Top Bar Quick Link 1 (Daily Feed)"
              value={draft.navigation.todayFeedLabel}
              onChange={(val) =>
                setDraft((prev) => ({
                  ...prev,
                  navigation: { ...prev.navigation, todayFeedLabel: val },
                }))
              }
            />
            <Field
              label="Top Bar Quick Link 2 (Explore Graph)"
              value={draft.navigation.exploreGraphLabel}
              onChange={(val) =>
                setDraft((prev) => ({
                  ...prev,
                  navigation: { ...prev.navigation, exploreGraphLabel: val },
                }))
              }
            />
            <Field
              label="Admin Panel Button Label"
              value={draft.navigation.adminPanelLabel}
              onChange={(val) =>
                setDraft((prev) => ({
                  ...prev,
                  navigation: { ...prev.navigation, adminPanelLabel: val },
                }))
              }
            />
          </div>

          <div className="border-t border-white/10 pt-4">
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-[#A98BFF]">
              Sidebar Pages (Show / Hide &amp; Rename)
            </h3>
            <p className="mb-3 text-[11px] text-[#F1EEF8]/55">
              Uncheck a page to remove it from the LMS sidebar and block access globally. Courses &amp; Profile stay enabled so learners can always apply for courses and manage their account.
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {NAV_LABEL_FIELDS.map(({ key, label }) => {
                const locked = key === 'courses' || key === 'profile';
                const isEnabled = locked ? true : draft.navigation.enabledPages?.[key] !== false;
                return (
                  <div
                    key={key}
                    className={`rounded-xl border p-3 transition ${
                      isEnabled
                        ? 'border-white/10 bg-white/[0.03]'
                        : 'border-rose-500/25 bg-rose-500/[0.06] opacity-75'
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#F1EEF8]/80">{label}</span>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px]">
                        <input
                          type="checkbox"
                          checked={isEnabled}
                          disabled={locked}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              navigation: {
                                ...prev.navigation,
                                enabledPages: {
                                  ...prev.navigation.enabledPages,
                                  [key]: e.target.checked,
                                },
                              },
                            }))
                          }
                        />
                        <span className={isEnabled ? 'text-emerald-300' : 'text-rose-300'}>
                          {locked ? 'Required' : isEnabled ? 'Enabled' : 'Removed'}
                        </span>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={draft.navigation.labels[key]}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          navigation: {
                            ...prev.navigation,
                            labels: { ...prev.navigation.labels, [key]: e.target.value },
                          },
                        }))
                      }
                      className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-white/10 pt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#A98BFF]">
                  Custom Pages
                </h3>
                <p className="text-[11px] text-[#F1EEF8]/55">
                  Create custom pages that appear in the sidebar and can be assigned to specific courses.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const id = `pg_${Date.now()}`;
                  setDraft((prev) => ({
                    ...prev,
                    navigation: {
                      ...prev.navigation,
                      customPages: [
                        ...(prev.navigation.customPages || []),
                        {
                          id,
                          label: 'New Page',
                          slug: `page-${(prev.navigation.customPages || []).length + 1}`,
                          eyebrow: 'Resource',
                          title: 'New Custom Page',
                          description: '',
                          body: '',
                          enabled: true,
                        },
                      ],
                    },
                  }));
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Add Page
              </Button>
            </div>

            {(draft.navigation.customPages || []).length === 0 ? (
              <p className="text-xs text-[#F1EEF8]/50">No custom pages created yet.</p>
            ) : (
              <div className="space-y-4">
                {(draft.navigation.customPages || []).map((cp, idx) => {
                  const updateCustomPage = (patch: Partial<typeof cp>) => {
                    setDraft((prev) => ({
                      ...prev,
                      navigation: {
                        ...prev.navigation,
                        customPages: (prev.navigation.customPages || []).map((item, i) =>
                          i === idx ? { ...item, ...patch } : item
                        ),
                      },
                    }));
                  };
                  return (
                    <div
                      key={cp.id}
                      className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#F1EEF8]/85">
                          <input
                            type="checkbox"
                            checked={cp.enabled}
                            onChange={(e) => updateCustomPage({ enabled: e.target.checked })}
                          />
                          <span>{cp.enabled ? 'Enabled in Sidebar' : 'Hidden'}</span>
                        </label>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-rose-300 hover:bg-rose-500/15"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              navigation: {
                                ...prev.navigation,
                                customPages: (prev.navigation.customPages || []).filter(
                                  (_, i) => i !== idx
                                ),
                              },
                            }))
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove Page
                        </Button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <Field
                          label="Sidebar Label"
                          value={cp.label}
                          onChange={(val) => updateCustomPage({ label: val })}
                          placeholder="e.g., Projects"
                        />
                        <Field
                          label="URL Slug"
                          value={cp.slug}
                          onChange={(val) =>
                            updateCustomPage({
                              slug: val.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, ''),
                            })
                          }
                          placeholder="e.g., projects"
                          hint={`/page/${cp.slug || 'slug'}`}
                        />
                        <Field
                          label="Eyebrow"
                          value={cp.eyebrow}
                          onChange={(val) => updateCustomPage({ eyebrow: val })}
                          placeholder="e.g., Cohort Hub"
                        />
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field
                          label="Page Title"
                          value={cp.title}
                          onChange={(val) => updateCustomPage({ title: val })}
                        />
                        <Field
                          label="Short Description"
                          value={cp.description}
                          onChange={(val) => updateCustomPage({ description: val })}
                        />
                      </div>
                      <Field
                        label="Intro / Fallback Body Text"
                        multiline
                        value={cp.body}
                        onChange={(val) => updateCustomPage({ body: val })}
                        placeholder="Optional summary shown if no blocks are added below..."
                      />
                      <CustomPageBlocksEditor
                        blocks={cp.blocks || []}
                        onChange={(blocks) => updateCustomPage({ blocks })}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Footer Tab */}
      {tab === 'footer' && (
        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">Footer Copy</h2>
            <Field
              label="Brand Description"
              multiline
              value={draft.footer.description}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, footer: { ...prev.footer, description: val } }))
              }
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Ecosystem Column Heading"
                value={draft.footer.ecosystemHeading}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    footer: { ...prev.footer, ecosystemHeading: val },
                  }))
                }
              />
              <Field
                label="Connect Column Heading"
                value={draft.footer.connectHeading}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    footer: { ...prev.footer, connectHeading: val },
                  }))
                }
              />
              <Field
                label="Copyright Text"
                value={draft.footer.copyrightText}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    footer: { ...prev.footer, copyrightText: val },
                  }))
                }
              />
              <Field
                label="Bottom Right Tagline"
                value={draft.footer.bottomTagline}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    footer: { ...prev.footer, bottomTagline: val },
                  }))
                }
              />
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#F8F7FB]">
                Footer Ecosystem Links
              </h2>
              <Button variant="outline" size="sm" onClick={addEcosystemLink}>
                <Plus className="h-3.5 w-3.5" /> Add Footer Link
              </Button>
            </div>
            <div className="space-y-3">
              {draft.footer.ecosystemLinks.map((item, idx) => (
                <div
                  key={idx}
                  className="grid items-end gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 sm:grid-cols-[1fr_1fr_auto]"
                >
                  <Field
                    label="Link Label"
                    value={item.label}
                    onChange={(val) => updateEcosystemLink(idx, { label: val })}
                  />
                  <Field
                    label="Route Path or URL"
                    value={item.to}
                    onChange={(val) => updateEcosystemLink(idx, { to: val })}
                    placeholder="/courses or https://..."
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeEcosystemLink(idx)}
                    className="text-rose-300 hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Auth Pages Tab */}
      {tab === 'auth' && (
        <Card className="space-y-5 p-6">
          <h2 className="font-display text-base font-bold text-[#F8F7FB]">
            Login, Register &amp; Reset Password Copy
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Login Top Pill Badge"
              value={draft.auth.badgeText}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, auth: { ...prev.auth, badgeText: val } }))
              }
            />
            <Field
              label="Google Sign-In Button Label"
              value={draft.auth.googleButtonLabel}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, auth: { ...prev.auth, googleButtonLabel: val } }))
              }
            />
            <Field
              label="Login Title"
              value={draft.auth.loginTitle}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, auth: { ...prev.auth, loginTitle: val } }))
              }
            />
            <Field
              label="Email Input Placeholder"
              value={draft.auth.emailPlaceholder}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, auth: { ...prev.auth, emailPlaceholder: val } }))
              }
            />
          </div>
          <Field
            label="Login Subtitle"
            multiline
            value={draft.auth.loginSubtitle}
            onChange={(val) =>
              setDraft((prev) => ({ ...prev, auth: { ...prev.auth, loginSubtitle: val } }))
            }
          />
          <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
            <Field
              label="Register Badge"
              value={draft.auth.registerBadge}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, auth: { ...prev.auth, registerBadge: val } }))
              }
            />
            <Field
              label="Register Title"
              value={draft.auth.registerTitle}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, auth: { ...prev.auth, registerTitle: val } }))
              }
            />
          </div>
          <Field
            label="Register Subtitle"
            multiline
            value={draft.auth.registerSubtitle}
            onChange={(val) =>
              setDraft((prev) => ({ ...prev, auth: { ...prev.auth, registerSubtitle: val } }))
            }
          />
          <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
            <Field
              label="Reset Password Title"
              value={draft.auth.resetTitle}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, auth: { ...prev.auth, resetTitle: val } }))
              }
            />
            <Field
              label="Reset Password Subtitle"
              multiline
              value={draft.auth.resetSubtitle}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, auth: { ...prev.auth, resetSubtitle: val } }))
              }
            />
          </div>
        </Card>
      )}

      {/* All Learner Pages Tab */}
      {tab === 'pages' && (
        <div className="space-y-6">
          {/* Dashboard */}
          <Card className="space-y-4 p-6">
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">Dashboard Page</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field
                label="Welcome Prefix"
                value={draft.pages.dashboard.welcomePrefix}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dashboard: { ...prev.pages.dashboard, welcomePrefix: val },
                    },
                  }))
                }
              />
              <Field
                label="Featured Button Label"
                value={draft.pages.dashboard.featuredCtaLabel}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dashboard: { ...prev.pages.dashboard, featuredCtaLabel: val },
                    },
                  }))
                }
              />
              <Field
                label="Explore Button Label"
                value={draft.pages.dashboard.exploreCtaLabel}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dashboard: { ...prev.pages.dashboard, exploreCtaLabel: val },
                    },
                  }))
                }
              />
              <Field
                label="Knowledge Graph Button Label"
                value={draft.pages.dashboard.graphCtaLabel}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dashboard: { ...prev.pages.dashboard, graphCtaLabel: val },
                    },
                  }))
                }
              />
              <Field
                label="Snapshot Heading"
                value={draft.pages.dashboard.snapshotHeading}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dashboard: { ...prev.pages.dashboard, snapshotHeading: val },
                    },
                  }))
                }
              />
              <Field
                label="Continue Learning Heading"
                value={draft.pages.dashboard.continueHeading}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dashboard: { ...prev.pages.dashboard, continueHeading: val },
                    },
                  }))
                }
              />
              <Field
                label="Recommended Heading"
                value={draft.pages.dashboard.recommendedHeading}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dashboard: { ...prev.pages.dashboard, recommendedHeading: val },
                    },
                  }))
                }
              />
              <Field
                label="Recommended Subheading"
                value={draft.pages.dashboard.recommendedSubheading}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dashboard: { ...prev.pages.dashboard, recommendedSubheading: val },
                    },
                  }))
                }
              />
              <Field
                label="Paths Heading"
                value={draft.pages.dashboard.pathsHeading}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dashboard: { ...prev.pages.dashboard, pathsHeading: val },
                    },
                  }))
                }
              />
              <Field
                label="Recent Videos Heading"
                value={draft.pages.dashboard.recentVideosHeading}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dashboard: { ...prev.pages.dashboard, recentVideosHeading: val },
                    },
                  }))
                }
              />
              <Field
                label="Bookmarks Heading"
                value={draft.pages.dashboard.bookmarksHeading}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dashboard: { ...prev.pages.dashboard, bookmarksHeading: val },
                    },
                  }))
                }
              />
              <Field
                label="Empty State Title"
                value={draft.pages.dashboard.emptyTitle}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dashboard: { ...prev.pages.dashboard, emptyTitle: val },
                    },
                  }))
                }
              />
            </div>
            <Field
              label="Hero Fallback Subtitle (when no featured node is set)"
              multiline
              value={draft.pages.dashboard.fallbackSubtitle}
              onChange={(val) =>
                setDraft((prev) => ({
                  ...prev,
                  pages: {
                    ...prev.pages,
                    dashboard: { ...prev.pages.dashboard, fallbackSubtitle: val },
                  },
                }))
              }
            />
            <Field
              label="Empty State Description"
              value={draft.pages.dashboard.emptyDescription}
              onChange={(val) =>
                setDraft((prev) => ({
                  ...prev,
                  pages: {
                    ...prev.pages,
                    dashboard: { ...prev.pages.dashboard, emptyDescription: val },
                  },
                }))
              }
            />
          </Card>

          {/* Daily Learning */}
          <Card className="space-y-4 p-6">
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">Daily Learning Page</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field
                label="Eyebrow"
                value={draft.pages.dailyLearning.eyebrow}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dailyLearning: { ...prev.pages.dailyLearning, eyebrow: val },
                    },
                  }))
                }
              />
              <Field
                label="Title"
                value={draft.pages.dailyLearning.title}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dailyLearning: { ...prev.pages.dailyLearning, title: val },
                    },
                  }))
                }
              />
              <Field
                label="Featured Badge"
                value={draft.pages.dailyLearning.featuredBadge}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dailyLearning: { ...prev.pages.dailyLearning, featuredBadge: val },
                    },
                  }))
                }
              />
              <Field
                label="Featured Button Label"
                value={draft.pages.dailyLearning.featuredCtaLabel}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dailyLearning: { ...prev.pages.dailyLearning, featuredCtaLabel: val },
                    },
                  }))
                }
              />
              <Field
                label="New Videos Heading"
                value={draft.pages.dailyLearning.newVideosHeading}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dailyLearning: { ...prev.pages.dailyLearning, newVideosHeading: val },
                    },
                  }))
                }
              />
              <Field
                label="Trending Heading"
                value={draft.pages.dailyLearning.trendingHeading}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dailyLearning: { ...prev.pages.dailyLearning, trendingHeading: val },
                    },
                  }))
                }
              />
              <Field
                label="Recently Updated Heading"
                value={draft.pages.dailyLearning.recentlyUpdatedHeading}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dailyLearning: { ...prev.pages.dailyLearning, recentlyUpdatedHeading: val },
                    },
                  }))
                }
              />
              <Field
                label="Empty Title"
                value={draft.pages.dailyLearning.emptyTitle || ''}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dailyLearning: { ...prev.pages.dailyLearning, emptyTitle: val },
                    },
                  }))
                }
              />
              <Field
                label="Empty Description"
                value={draft.pages.dailyLearning.emptyDescription || ''}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: {
                      ...prev.pages,
                      dailyLearning: { ...prev.pages.dailyLearning, emptyDescription: val },
                    },
                  }))
                }
              />
            </div>
            <Field
              label="Page Description"
              multiline
              value={draft.pages.dailyLearning.description}
              onChange={(val) =>
                setDraft((prev) => ({
                  ...prev,
                  pages: {
                    ...prev.pages,
                    dailyLearning: { ...prev.pages.dailyLearning, description: val },
                  },
                }))
              }
            />
          </Card>

          {/* All other learner pages */}
          {BASIC_PAGES.map(({ key, title, hasSearch, hasEmpty }) => (
            <Card key={key} className="space-y-4 p-6">
              <h2 className="font-display text-base font-bold text-[#F8F7FB]">{title}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Eyebrow"
                  value={draft.pages[key].eyebrow}
                  onChange={(val) =>
                    setDraft((prev) => ({
                      ...prev,
                      pages: { ...prev.pages, [key]: { ...prev.pages[key], eyebrow: val } },
                    }))
                  }
                />
                <Field
                  label="Title"
                  value={draft.pages[key].title}
                  onChange={(val) =>
                    setDraft((prev) => ({
                      ...prev,
                      pages: { ...prev.pages, [key]: { ...prev.pages[key], title: val } },
                    }))
                  }
                />
              </div>
              <Field
                label="Description"
                multiline
                value={draft.pages[key].description}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    pages: { ...prev.pages, [key]: { ...prev.pages[key], description: val } },
                  }))
                }
              />
              {hasSearch && (
                <Field
                  label="Search Placeholder"
                  value={draft.pages[key].searchPlaceholder || ''}
                  onChange={(val) =>
                    setDraft((prev) => ({
                      ...prev,
                      pages: {
                        ...prev.pages,
                        [key]: { ...prev.pages[key], searchPlaceholder: val },
                      },
                    }))
                  }
                />
              )}
              {hasEmpty && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Empty State Title"
                    value={draft.pages[key].emptyTitle || ''}
                    onChange={(val) =>
                      setDraft((prev) => ({
                        ...prev,
                        pages: {
                          ...prev.pages,
                          [key]: { ...prev.pages[key], emptyTitle: val },
                        },
                      }))
                    }
                  />
                  <Field
                    label="Empty State Description"
                    value={draft.pages[key].emptyDescription || ''}
                    onChange={(val) =>
                      setDraft((prev) => ({
                        ...prev,
                        pages: {
                          ...prev.pages,
                          [key]: { ...prev.pages[key], emptyDescription: val },
                        },
                      }))
                    }
                  />
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Sticky Bottom Save Bar */}
      <div className="flex justify-end border-t border-white/10 pt-4">
        <Button variant="cyan" onClick={handleSave} loading={saving}>
          <Save className="h-4 w-4" /> Save All Site Content &amp; Links
        </Button>
      </div>
    </div>
  );
}
