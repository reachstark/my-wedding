<script setup>
import { computed, watch, onUnmounted } from "vue";
import { AlertTriangle } from "lucide-vue-next";
import { useI18n } from "@/composables/useI18n";

const props = defineProps({
  isOpen: Boolean,
  title: {
    type: String,
    default: "",
  },
  message: {
    type: String,
    default: "",
  },
  confirmText: {
    type: String,
    default: "",
  },
  cancelText: {
    type: String,
    default: "",
  },
});

const emit = defineEmits(["confirm", "cancel"]);
const { t } = useI18n();

const resolvedTitle = computed(() => props.title || t("common.confirm"));
const resolvedConfirm = computed(() => props.confirmText || t("common.delete"));
const resolvedCancel = computed(() => props.cancelText || t("common.cancel"));

const handleKeydown = (e) => {
  if (e.key === "Escape" && props.isOpen) {
    emit("cancel");
  }
};

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      window.addEventListener("keydown", handleKeydown);
    } else {
      window.removeEventListener("keydown", handleKeydown);
    }
  },
  { immediate: true },
);

onUnmounted(() => {
  window.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="isOpen"
        role="dialog"
        aria-modal="true"
        :aria-label="resolvedTitle"
        class="fixed inset-0 z-70 flex items-center justify-center bg-[#261E1B]/45 dark:bg-black/75 p-4 transition-colors"
        @click="$emit('cancel')"
      >
        <div
          class="bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] rounded-2xl shadow-2xl max-w-sm w-full p-6"
          @click.stop
        >
          <div class="flex items-start gap-3.5 mb-3">
            <div
              class="w-10 h-10 rounded-xl bg-[#FBECEF] dark:bg-[#3A1C22] flex items-center justify-center shrink-0"
            >
              <AlertTriangle
                class="w-5 h-5 text-[#9E2A3B] dark:text-[#F08A98]"
                :stroke-width="1.75"
              />
            </div>
            <div>
              <h3
                class="font-serif text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6]"
              >
                {{ resolvedTitle }}
              </h3>
              <p
                class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mt-1.5 leading-relaxed"
              >
                {{ message }}
              </p>
            </div>
          </div>

          <div class="flex justify-end gap-3 mt-6">
            <button
              type="button"
              @click="$emit('cancel')"
              class="min-h-[44px] px-4 py-2 text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] bg-[#F3EDE4] dark:bg-[#2B2326] hover:bg-[#EAE1D3] dark:hover:bg-[#3B3034] rounded-lg transition-colors cursor-pointer"
            >
              {{ resolvedCancel }}
            </button>
            <button
              type="button"
              @click="$emit('confirm')"
              class="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] rounded-lg transition-colors cursor-pointer"
            >
              {{ resolvedConfirm }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.18s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
