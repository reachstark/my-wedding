<script setup>
import { Languages } from "lucide-vue-next";
import { useI18n } from "@/composables/useI18n";

defineProps({
  compact: {
    type: Boolean,
    default: false,
  },
});

const { isKhmer, toggleLocale, t } = useI18n();
</script>

<template>
  <button
    type="button"
    @click="toggleLocale"
    :aria-label="t('common.switchLanguage')"
    :title="t('common.switchLanguage')"
    class="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] bg-white/90 dark:bg-[#211B1D]/90 text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] hover:border-[#7C2D3E]/40 dark:hover:border-[#E07A8E]/40 transition-colors cursor-pointer shrink-0"
  >
    <Languages
      class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E] shrink-0"
      :stroke-width="1.75"
    />
    <span v-if="!compact" class="leading-none">{{
      isKhmer ? "ខ្មែរ" : "EN"
    }}</span>
    <span v-else class="leading-none">{{ isKhmer ? "ខ្មែរ" : "EN" }}</span>
  </button>
</template>
