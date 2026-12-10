import React from 'react';
/** True in the SixHoursClean composition: the film's picture without its overlays (clock, cards, tags, labels), for the
 *  vertical Shorts, which crop the frame and set their own text at phone size (scripts/make_shorts.py). */
export const CleanCtx = React.createContext(false);
