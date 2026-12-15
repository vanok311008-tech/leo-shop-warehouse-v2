import { onScopeDispose, ref, watch } from 'vue';

export function useFilePreviews(files) {
  const previews = ref([]);
  const release = () => previews.value.forEach(({ url }) => URL.revokeObjectURL(url));

  watch(
    files,
    (list) => {
      release();
      previews.value = list.map((file) => ({ name: file.name, url: URL.createObjectURL(file) }));
    },
    { immediate: true }
  );
  onScopeDispose(release);

  return previews;
}
