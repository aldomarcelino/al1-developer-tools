import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

const minimum = 1;
const maximum = 6;

export function usePreviewZoom(editor: RefObject<HTMLElement | null>, active: boolean) {
  const [zoom, setZoom] = useState(1);
  const currentZoom = useRef(1);
  const anchor = useRef<{
    viewport: HTMLElement;
    image: HTMLElement;
    x: number;
    y: number;
    u: number;
    v: number;
  } | null>(null);

  function changeZoom(
    next: number,
    viewport?: HTMLElement,
    clientX?: number,
    clientY?: number
  ) {
    const value = Math.max(minimum, Math.min(maximum, next));
    if (value === currentZoom.current) return;
    const visible =
      viewport ??
      editor.current?.querySelector<HTMLElement>("[data-zoom-viewport]:not([hidden] *)");
    const image = visible?.querySelector<HTMLElement>("[data-zoom-image]");
    if (visible && image) {
      const box = visible.getBoundingClientRect();
      const photo = image.getBoundingClientRect();
      const x = clientX ?? box.left + visible.clientWidth / 2;
      const y = clientY ?? box.top + visible.clientHeight / 2;
      anchor.current =
        photo.width && photo.height
          ? {
              viewport: visible,
              image,
              x,
              y,
              u: Math.max(0, Math.min(1, (x - photo.left) / photo.width)),
              v: Math.max(0, Math.min(1, (y - photo.top) / photo.height)),
            }
          : null;
    }
    currentZoom.current = value;
    setZoom(value);
  }

  useLayoutEffect(() => {
    const pending = anchor.current;
    if (!pending) return;
    const { viewport, image, x, y, u, v } = pending;
    const photo = image.getBoundingClientRect();
    viewport.scrollLeft += photo.left + photo.width * u - x;
    viewport.scrollTop += photo.top + photo.height * v - y;
    anchor.current = null;
  }, [zoom]);

  const wheel = useEffectEvent((event: WheelEvent) => {
    if (!event.ctrlKey || !(event.target instanceof Element) || !event.deltaY) return;
    const viewport = event.target.closest<HTMLElement>("[data-zoom-viewport]");
    if (!viewport || !event.cancelable) return;
    event.preventDefault();
    const scale =
      event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
    changeZoom(
      currentZoom.current * Math.exp(-event.deltaY * scale * 0.012),
      viewport,
      event.clientX,
      event.clientY
    );
  });

  useEffect(() => {
    const surface = editor.current;
    if (!active || !surface) return;
    surface.addEventListener("wheel", wheel, { passive: false });
    return () => surface.removeEventListener("wheel", wheel);
  }, [active, editor]);

  return { zoom, changeZoom, minimum, maximum };
}
