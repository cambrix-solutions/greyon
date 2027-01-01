<template>
  <q-page padding>
    <AdminPageHeader
      eyebrow="Publishing"
      title="News"
      :subtitle="`${filtered.length} articles · site stories, not room stock`"
    >
      <template #actions>
        <q-btn
          outline
          no-caps
          color="primary"
          label="View live"
          to="/news"
          target="_blank"
        />
        <q-btn
          v-if="auth.canAction('news', 'create')"
          unelevated
          no-caps
          color="primary"
          icon="add"
          label="Add article"
          @click="openCreate"
        />
      </template>
      <template #toolbar>
        <q-input
          :model-value="query"
          dense
          outlined
          clearable
          placeholder="Search articles…"
          style="min-width: min(100%, 240px); background: #fff"
          @update:model-value="onQueryUpdate"
        >
          <template #prepend><q-icon name="search" /></template>
        </q-input>
        <GySelect
          v-model="statusFilter"
          :options="statusOptions"
          dense
          outlined
          emit-value
          map-options
          options-dense
          label="Status"
          style="min-width: 140px; background: #fff"
        />
        <GySelect
          v-model="locationFilter"
          :options="locationFilterOptions"
          dense
          outlined
          emit-value
          map-options
          options-dense
          label="Destination"
          style="min-width: 180px; background: #fff"
        />
      </template>
    </AdminPageHeader>

    <p v-reveal class="pub-note">
      Attach a destination when a story is about a city. Leave it blank for
      site-wide brand news. Managers only see articles for their destinations.
    </p>

    <div v-reveal class="news-grid">
      <article v-for="item in filtered" :key="item.id" class="news-card">
        <div class="news-card__media" v-if="item.coverImage">
          <img :src="item.coverImage" :alt="item.title" />
        </div>
        <div class="news-card__body">
          <div class="news-card__top">
            <span class="news-card__date">{{ item.publishedAt }}</span>
            <span class="news-card__status" :data-status="item.status">{{
              item.status
            }}</span>
          </div>
          <p v-if="destinationLabel(item)" class="news-card__dest">{{
            destinationLabel(item)
          }}</p>
          <h2 class="news-card__title">{{ item.title }}</h2>
          <p class="news-card__excerpt">{{ item.excerpt }}</p>
          <p class="news-card__slug">{{ item.slug }}</p>
        </div>
        <div class="news-card__foot">
          <AdminEntityActions
            :status="item.status"
            :status-options="cms.statusOptions"
            :status-disable="!auth.canAction('news', 'update')"
            :primary-label="
              item.status !== 'published' && auth.canAction('news', 'update')
                ? 'Publish'
                : undefined
            "
            :primary-show="
              item.status !== 'published' && auth.canAction('news', 'update')
            "
            :actions="[
              {
                key: 'edit',
                icon: 'edit',
                tip: 'Edit article',
                show: auth.canAction('news', 'update'),
                onClick: () => openEdit(item)
              },
              {
                key: 'live',
                icon: 'open_in_new',
                tip: 'View live',
                show: item.status === 'published',
                to: `/news/${item.slug}`,
                target: '_blank'
              },
              {
                key: 'delete',
                icon: 'delete',
                tip: 'Delete',
                danger: true,
                show: auth.canAction('news', 'delete'),
                onClick: () => remove(item.id)
              }
            ]"
            @update:status="(v: string) => setStatus(item.id, v)"
            @primary="setStatus(item.id, 'published')"
          />
        </div>
      </article>

      <div v-if="!filtered.length" class="news-grid__empty">
        No articles match.
        <q-btn
          v-if="auth.canAction('news', 'create')"
          flat
          dense
          color="primary"
          label="Add article"
          @click="openCreate"
        />
      </div>
    </div>

    <AdminDialog
      v-model="dialog"
      size="xl"
      icon="newspaper"
      eyebrow="Publishing"
      :title="editing ? 'Edit article' : 'Add article'"
      subtitle="Stories for the public news feed — optionally tied to a destination."
    >
      <AdminFormSection title="Essentials" :columns="2">
        <q-input v-model="form.title" label="Title" outlined dense />
        <GySelect
          v-model="form.status"
          :options="cms.statusOptions"
          label="Status"
          outlined
          dense
        />
        <GySelect
          v-model="form.locationId"
          :options="locationFormOptions"
          label="Destination"
          outlined
          dense
          emit-value
          map-options
          clearable
          hint="Optional — leave blank for site-wide news"
          class="admin-form-span-2"
        />
      </AdminFormSection>
      <AdminFormSection
        title="Cover image"
        hint="Drop, browse, or paste a URL. Shown on the news list and article page."
      >
        <ImageDropField
          v-model="form.coverImage"
          folder="news"
          title="Drop or browse cover image"
          :alt-hint="form.title || 'Article cover'"
          @update:busy="uploadBusy = $event"
        />
      </AdminFormSection>
      <AdminFormSection title="Details" :columns="2">
        <q-input v-model="form.slug" label="URL slug" outlined dense />
        <q-input
          v-model="form.publishedAt"
          type="date"
          label="Publish date"
          outlined
          dense
        />
      </AdminFormSection>
      <AdminFormSection
        title="Story"
        hint="Excerpt appears in lists; body is the full article."
      >
        <q-input v-model="form.excerpt" label="Excerpt" outlined dense />
        <q-input
          v-model="form.body"
          label="Body"
          type="textarea"
          outlined
          autogrow
          hint="HTML allowed"
        />
      </AdminFormSection>
      <AdminFormSection title="SEO" :columns="2">
        <q-input v-model="form.seoTitle" label="SEO title" outlined dense />
        <q-input
          v-model="form.seoDescription"
          label="SEO description"
          outlined
          dense
        />
      </AdminFormSection>
      <template #actions>
        <q-btn flat no-caps label="Cancel" v-close-popup />
        <q-btn
          v-if="
            editing
              ? auth.canAction('news', 'update')
              : auth.canAction('news', 'create')
          "
          color="primary"
          unelevated
          no-caps
          :label="editing ? 'Save changes' : 'Create article'"
          :disable="uploadBusy"
          :loading="uploadBusy"
          @click="save"
        />
      </template>
    </AdminDialog>
  </q-page>
</template>

<script setup lang="ts">
import GySelect from "@/components/GySelect.vue";
import { computed, onMounted, reactive, ref } from "vue";
import { useQuasar } from "quasar";
import AdminDialog from "@/components/admin/AdminDialog.vue";
import AdminEntityActions from "@/components/admin/AdminEntityActions.vue";
import AdminFormSection from "@/components/admin/AdminFormSection.vue";
import AdminPageHeader from "@/components/admin/AdminPageHeader.vue";
import ImageDropField from "@/components/admin/ImageDropField.vue";
import { useAuthStore } from "@/stores/auth-store";
import { useCmsStore } from "@/stores/cms-store";
import type { ContentStatus, NewsArticle } from "@/types/greyon";

const cms = useCmsStore();
const auth = useAuthStore();
const $q = useQuasar();

onMounted(async () => {
  await Promise.all([cms.ensureNews(), cms.ensureLocations()]);
});

const dialog = ref(false);
const editing = ref<string | null>(null);
const uploadBusy = ref(false);
const query = ref("");
const statusFilter = ref("all");
const locationFilter = ref("all");
const statusOptions = [
  { label: "All statuses", value: "all" },
  ...cms.statusOptions.map(s => ({ label: s, value: s }))
];

const locationOptions = computed(() =>
  cms.locations
    .filter(l => auth.canAccessLocation(l.id))
    .map(l => ({ label: l.name, value: l.id }))
);

const locationFilterOptions = computed(() => [
  { label: "All destinations", value: "all" },
  { label: "Site-wide (no destination)", value: "none" },
  ...locationOptions.value
]);

const locationFormOptions = computed(() => [
  { label: "Site-wide (no destination)", value: null },
  ...locationOptions.value
]);

const form = reactive({
  title: "",
  slug: "",
  locationId: null as string | null,
  coverImage: "",
  excerpt: "",
  body: "",
  publishedAt: new Date().toISOString().slice(0, 10),
  status: "draft" as ContentStatus,
  seoTitle: "",
  seoDescription: ""
});

function onQueryUpdate(value: string | number | null) {
  query.value = value == null ? "" : String(value);
}

function destinationLabel(item: NewsArticle) {
  if (item.locationName) return item.locationName;
  if (item.locationId) {
    return cms.getLocationById(item.locationId)?.name ?? "Destination";
  }
  return "Site-wide";
}

const filtered = computed(() => {
  const q = (query.value ?? "").trim().toLowerCase();
  return cms.news.filter(item => {
    if (statusFilter.value !== "all" && item.status !== statusFilter.value)
      return false;
    if (locationFilter.value === "none" && item.locationId) return false;
    if (
      locationFilter.value !== "all" &&
      locationFilter.value !== "none" &&
      item.locationId !== locationFilter.value
    ) {
      return false;
    }
    if (!q) return true;
    return `${item.title} ${item.excerpt} ${item.slug} ${item.locationName ?? ""}`
      .toLowerCase()
      .includes(q);
  });
});

function openCreate() {
  editing.value = null;
  uploadBusy.value = false;
  form.title = "";
  form.slug = "";
  form.locationId =
    locationFilter.value !== "all" && locationFilter.value !== "none"
      ? locationFilter.value
      : null;
  form.coverImage = "";
  form.excerpt = "";
  form.body = "<p></p>";
  form.publishedAt = new Date().toISOString().slice(0, 10);
  form.status = "draft";
  form.seoTitle = "";
  form.seoDescription = "";
  dialog.value = true;
}

function openEdit(item: NewsArticle) {
  editing.value = item.id;
  uploadBusy.value = false;
  form.title = item.title;
  form.slug = item.slug;
  form.locationId = item.locationId ?? null;
  form.coverImage = item.coverImage;
  form.excerpt = item.excerpt;
  form.body = item.body;
  form.publishedAt = item.publishedAt;
  form.status = item.status;
  form.seoTitle = item.seoTitle ?? "";
  form.seoDescription = item.seoDescription ?? "";
  dialog.value = true;
}

async function save() {
  if (!form.title) {
    $q.notify({ type: "negative", message: "Title is required." });
    return;
  }
  const cover = form.coverImage.trim();
  if (!cover) {
    $q.notify({ type: "negative", message: "Cover image is required." });
    return;
  }
  if (cover.startsWith("data:")) {
    $q.notify({
      type: "negative",
      message: "Wait for the cover upload to finish, or paste a hosted URL."
    });
    return;
  }
  try {
    await cms.upsertNews({
      ...(editing.value ? { id: editing.value } : {}),
      title: form.title,
      slug: form.slug,
      locationId: form.locationId,
      coverImage: cover,
      excerpt: form.excerpt,
      body: form.body,
      publishedAt: form.publishedAt,
      status: form.status,
      ...(form.seoTitle ? { seoTitle: form.seoTitle } : {}),
      ...(form.seoDescription ? { seoDescription: form.seoDescription } : {})
    });
    dialog.value = false;
    $q.notify({ type: "positive", message: "Article saved." });
  } catch (e) {
    $q.notify({
      type: "negative",
      message: e instanceof Error ? e.message : "Save failed."
    });
  }
}

async function setStatus(id: string, status: string) {
  const item = cms.news.find(n => n.id === id);
  if (!item) return;
  try {
    await cms.upsertNews({ ...item, status: status as ContentStatus });
    $q.notify({ type: "positive", message: `Article → ${status}` });
  } catch (e) {
    $q.notify({
      type: "negative",
      message: e instanceof Error ? e.message : "Update failed."
    });
  }
}

function remove(id: string) {
  $q.dialog({ title: "Delete article?", cancel: true, persistent: true }).onOk(
    async () => {
      try {
        await cms.deleteNews(id);
        $q.notify({ type: "positive", message: "Article deleted." });
      } catch (e) {
        $q.notify({
          type: "negative",
          message: e instanceof Error ? e.message : "Delete failed."
        });
      }
    }
  );
}
</script>

<style scoped>
.pub-note {
  margin: 0 0 1rem;
  padding: 0.75rem 1rem;
  background: #fff;
  border: 1px solid rgba(84, 88, 89, 0.16);
  border-radius: 0;
  font-size: 0.86rem;
  color: var(--gy-muted);
  line-height: 1.45;
}

.news-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1rem;
}

.news-card {
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid rgba(28, 36, 33, 0.08);
  border-radius: 0;
  overflow: hidden;
}

.news-card__media {
  aspect-ratio: 16 / 10;
  background: var(--gy-stone);
}

.news-card__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.news-card__body {
  padding: 0.95rem 1rem 0.5rem;
  flex: 1;
}

.news-card__top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.news-card__date {
  font-size: 0.75rem;
  color: var(--gy-muted);
}

.news-card__dest {
  margin: 0.4rem 0 0;
  font-size: 0.68rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--gy-gold-deep);
  font-weight: 600;
}

.news-card__status {
  font-size: 0.68rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 0.2rem 0.45rem;
  border-radius: 0;
  background: rgba(28, 36, 33, 0.06);
  color: var(--gy-muted);
}

.news-card__status[data-status="published"] {
  background: rgba(84, 88, 89, 0.14);
  color: var(--gy-gold-deep);
}

.news-card__title {
  margin: 0.45rem 0 0;
  font-family: var(--font-display);
  font-size: 1.15rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.25;
}

.news-card__excerpt {
  margin: 0.4rem 0 0;
  font-size: 0.86rem;
  color: var(--gy-muted);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.news-card__slug {
  margin: 0.35rem 0 0;
  font-size: 0.75rem;
  color: var(--gy-muted);
  opacity: 0.8;
}

.news-card__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  padding: 0.65rem 1rem 0.9rem;
  border-top: 1px solid rgba(28, 36, 33, 0.06);
}

.news-grid__empty {
  grid-column: 1 / -1;
  text-align: center;
  padding: 2rem 1rem;
  color: var(--gy-muted);
  background: #fff;
  border-radius: 0;
  border: 1px dashed rgba(28, 36, 33, 0.15);
}
</style>
