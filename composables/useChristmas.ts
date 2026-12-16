/**
 * 圣诞季模式：12 月 1 日到 1 月 6 日自动开启，用户选择写入 cookie。
 * 使用 useState 锁定服务端判断，避免 SSR 水合时因日期/时区产生闪烁。
 */
export function isChristmasSeason(date = new Date()) {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return month === 12 || (month === 1 && day <= 6);
}

export function useChristmas() {
  const override = useCookie<'on' | 'off' | null>('vt_xmas', {
    default: () => null,
    path: '/',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 60
  });
  const seasonal = useState('vt-xmas-season', () => isChristmasSeason());
  const enabled = computed(() => override.value ? override.value === 'on' : seasonal.value);

  function setChristmas(next: boolean) {
    override.value = next ? 'on' : 'off';
  }

  function toggleChristmas() {
    setChristmas(!enabled.value);
  }

  return { enabled, seasonal, setChristmas, toggleChristmas };
}
