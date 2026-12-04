"""28: an operator's desk in daylight (ESO/M. Zamani, CC BY 4.0), cropped to 16:9 at 3840x2160, with the corners of the
screens the shot replaces (plate pixels).  r8_desk.py <out.jpg> <out.json>"""
import sys, json, cv2
im = cv2.imread('assets_src/r8/L_H9A9813-CC.jpg'); S = im.shape[1] / 1800
Y0 = 250; H = int(round(im.shape[1] * 9 / 16)); im = im[Y0:Y0 + H]; k = 3840 / im.shape[1]
im = cv2.resize(im, (3840, 2160), interpolation=cv2.INTER_AREA)
# the paper sign on the chair names another telescope ("3P6 TELESCOPE OPERATOR"); in our story this is the survey
# operator's desk, so the lettering is painted out and the sheet left blank (the ESO logo on it stays)
box = (160, 880, 400, 1020)  # x0, y0, x1, y1 in plate pixels, round the two lines of text
reg = im[box[1]:box[3], box[0]:box[2]]
m = (cv2.cvtColor(reg, cv2.COLOR_BGR2GRAY) < 150).astype('uint8') * 255
m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
mask = cv2.copyMakeBorder(m, box[1], 2160 - box[3], box[0], 3840 - box[2], cv2.BORDER_CONSTANT, value=0)
im = cv2.inpaint(im, mask, 7, cv2.INPAINT_TELEA)
cv2.imwrite(sys.argv[1], im, [cv2.IMWRITE_JPEG_QUALITY, 92])
q = lambda pts: [[round(x * S * k, 1), round((y * S - Y0) * k, 1)] for x, y in pts]
D = {'L': q([(982, 297), (1092, 278), (1092, 518), (980, 512)]), 'R': q([(1100, 272), (1222, 248), (1225, 565), (1100, 525)]),
           'BIG': q([(1405, 100), (1800, 40), (1800, 665), (1385, 605)])}
open(sys.argv[2], 'w').write('// screen corners in the 3840x2160 plate (written by ' + sys.argv[0] + ')\nexport default ' + json.dumps(D) + ' as Record<string, number[][]>;\n')
