<template>
  <q-page class="gy-section">
    <SeoHead
      v-if="page"
      :title="page.seoTitle || page.title"
      :description="page.seoDescription || page.subtitle || page.title"
    />
    <div v-if="loading" class="gy-container cms-page">
      <p class="cms-page__sub">Loading…</p>
    </div>
    <div v-else-if="page" class="gy-container cms-page">
      <p class="gy-eyebrow">Page</p>
      <h1 class="gy-display">{{ page.title }}</h1>
      <p v-if="page.subtitle" class="cms-page__sub">{{ page.subtitle }}</p>
      <div class="cms-page__content">
        <CmsBlocks :blocks="page.blocks" />
      </div>
    </div>
    <div v-else class="gy-container cms-page cms-page--missing">
      <p class="gy-eyebrow">Not found</p>
      <h1 class="gy-display">This page isn’t available</h1>
      <p class="cms-page__sub">
        It may be unpublished, or the address is wrong.
      </p>
      <router-link to="/" class="gy-btn">Back to home</router-link>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { useRoute } from "vue-router";
import CmsBlocks from "@/components/CmsBlocks.vue";
import SeoHead from "@/components/SeoHead.vue";
import {
  fetchPublicCmsPage,
  type CmsPage
} from "@/services/engine/adminAccess";

const route = useRoute();
const page = ref<CmsPage | null>(null);
const loading = ref(true);

watch(
  () => String(route.params.slug || ""),
  async slug => {
    page.value = null;
    loading.value = true;
    if (!slug) {
      loading.value = false;
      return;
    }
    try {
      page.value = await fetchPublicCmsPage(slug);
    } catch {
      page.value = null;
    } finally {
      loading.value = false;
    }
  },
  { immediate: true }
);
</script>

<style scoped>
.cms-page {
  max-width: 42rem;
}

.cms-page__sub {
  margin: -0.5rem 0 1.25rem;
  color: var(--gy-muted);
}

.cms-page h1 {
  margin: 0 0 1.25rem;
  font-size: var(--gy-text-display);
}

.cms-page__content {
  line-height: 1.8;
  color: var(--gy-forest);
}

.cms-page--missing .gy-btn {
  margin-top: 0.5rem;
}
</style>
