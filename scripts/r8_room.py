"""38: the VLT control room on an ordinary night (ESO, CC BY 4.0, a 360° panorama). The camera turns slowly inside the
panorama, from behind a pillar out to the room and the Unit Telescope consoles. r8_room.py <out.mp4|still.jpg> [frame]"""
import sys, subprocess, numpy as np, cv2
sys.path.insert(0, 'scripts'); from pano_view import view
cv2.setNumThreads(4)
P = cv2.imread('assets_src/r8/L_cb-cr-night-pan2.jpg')
N = 319
def frame(i):
    t = i / (N - 1); e = t * t * (3 - 2 * t) * 0.85 + t * 0.15
    v = view(P, 183 + 32 * e, -3 + 1.5 * e, 78 - 4 * e, 2560, 1440).astype(np.float32) / 255
    v = v ** 1.12 * np.array([1.0, 0.97, 0.93], np.float32)   # BGR: a touch cooler and denser than the published grade
    return np.clip(v * 255, 0, 255).astype(np.uint8)
if __name__ == '__main__':
    out = sys.argv[1]
    if out.endswith('.jpg'):
        cv2.imwrite(out, frame(int(sys.argv[2])), [cv2.IMWRITE_JPEG_QUALITY, 92]); sys.exit()
    pr = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', '2560x1440', '-r', '30', '-i', '-',
                           '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    for i in range(N): pr.stdin.write(frame(i).tobytes())
    pr.stdin.close(); pr.wait(); print('wrote', out)
