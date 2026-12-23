<script setup>
import { computed } from "vue";

const props = defineProps({
  percentage: {
    type: Number,
    default: 0,
  },
  tone: {
    type: String,
    default: "gold", // 'gold' | 'claret' | 'sage' | 'danger'
  },
  size: {
    type: String,
    default: "sm", // 'xs' | 'sm' | 'md'
  },
  indeterminate: {
    type: Boolean,
    default: false,
  },
  ariaLabel: {
    type: String,
    default: "Progress",
  },
});

const clampedPct = computed(() => {
  const num = Number(props.percentage);
  if (Number.isNaN(num)) return 0;
  return Math.max(0, Math.min(100, num));
});

const state = computed(() => {
  if (props.indeterminate) return "indeterminate";
  if (clampedPct.value <= 0) return "idle";
  if (clampedPct.value >= 100) return "complete";
  return "active";
});

const sizeClass = computed(() => {
  if (props.size === "xs") return "h-1.5";
  if (props.size === "md") return "h-2.5";
  return "h-2";
});

const fillToneClass = computed(() => {
  if (props.tone === "danger") return "bg-[#9E2A3B] dark:bg-[#F08A98]";
  if (props.tone === "sage") return "bg-[#2E6B4E] dark:bg-[#78C7A0]";
  if (props.tone === "claret") return "bg-[#7C2D3E] dark:bg-[#9A3B4F]";
  return "bg-[#9A7336] dark:bg-[#D4AF6A]";
});

const idleWaveClass = computed(() => {
  if (props.tone === "danger") {
    return "from-transparent via-[#9E2A3B]/28 dark:via-[#F08A98]/28 to-transparent";
  }
  if (props.tone === "sage") {
    return "from-transparent via-[#2E6B4E]/28 dark:via-[#78C7A0]/28 to-transparent";
  }
  if (props.tone === "claret") {
    return "from-transparent via-[#7C2D3E]/28 dark:via-[#E07A8E]/28 to-transparent";
  }
  return "from-transparent via-[#9A7336]/32 dark:via-[#D4AF6A]/30 to-transparent";
});
</script>

<template>
  <div
    role="progressbar"
    :aria-label="ariaLabel"
    :aria-valuemin="indeterminate ? undefined : 0"
    :aria-valuemax="indeterminate ? undefined : 100"
    :aria-valuenow="indeterminate ? undefined : Math.round(clampedPct)"
    :data-state="state"
    class="relative w-full rounded-full overflow-hidden bg-[#F3EDE4] dark:bg-[#2B2326]"
    :class="sizeClass"
  >
    <div
      class="progress-idle-wave pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r"
      :class="[
        idleWaveClass,
        state === 'idle' ? 'opacity-100' : 'opacity-55',
      ]"
    ></div>

    <div
      v-if="state === 'idle'"
      class="progress-idle-beacon pointer-events-none absolute inset-y-0 left-0 w-5 rounded-full"
      :class="fillToneClass"
    ></div>

    <div
      v-else-if="state === 'indeterminate'"
      class="progress-indeterminate-ribbon absolute inset-y-0 left-0 w-2/5 rounded-full"
      :class="fillToneClass"
    ></div>

    <div
      v-else
      class="relative h-full rounded-full overflow-hidden transition-[width] duration-700 ease-out"
      :class="fillToneClass"
      :style="{ width: `${clampedPct}%` }"
    >
      <div
        class="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 dark:via-white/35 to-transparent"
        :class="
          state === 'complete'
            ? 'progress-complete-sheen'
            : 'progress-fill-sheen'
        "
      ></div>
    </div>
  </div>
</template>
