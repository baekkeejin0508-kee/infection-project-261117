export function scrollThumb(viewHeight, contentHeight, scrollTop, trackHeight) {
  const height=Math.min(trackHeight, Math.max(24, trackHeight * viewHeight / Math.max(1,contentHeight)))
  const progress=Math.max(0,Math.min(1,scrollTop / Math.max(1,contentHeight-viewHeight)))
  return { height, top: progress * (trackHeight-height) }
}
