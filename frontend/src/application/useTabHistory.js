import { watch } from 'vue';
import { canOpenTab } from '../domain/tabs.js';
import { useSession } from './useSession.js';

export function useTabHistory() {
  const { activeTab, entered, currentUser } = useSession();

  const openFromUrl = () => {
    const tab = window.location.hash.slice(1);
    if (entered.value && canOpenTab(tab, currentUser.value)) activeTab.value = tab;
  };

  openFromUrl();
  window.addEventListener('popstate', openFromUrl);

  watch(
    [activeTab, entered],
    ([tab, isInside]) => {
      const { pathname, search, hash } = window.location;
      if (!isInside) window.history.replaceState(null, '', pathname + search);
      else if (!hash) window.history.replaceState(null, '', `#${tab}`);
      else if (hash !== `#${tab}`) window.history.pushState(null, '', `#${tab}`);
    },
    { immediate: true }
  );
}
