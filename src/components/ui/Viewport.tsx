import { createContext, useContext } from 'react';
import { useWindowDimensions } from 'react-native';

import { isLandscape } from '../../lib/layout';

type Size = { width: number; height: number };

/**
 * The size of the area the app is drawn in. On a desktop browser the app sits in a
 * portrait phone frame inside a wide window, so the window's size would say "landscape"
 * while the app is not: `IPhoneFrame` provides the frame's screen size here instead.
 */
export const ViewportContext = createContext<Size | null>(null);

/** The app's size and whether it uses the landscape layout (side rail, two panes). */
export function useViewport(): Size & { landscape: boolean } {
  const window = useWindowDimensions();
  const { width, height } = useContext(ViewportContext) ?? window;
  return { width, height, landscape: isLandscape(width, height) };
}
