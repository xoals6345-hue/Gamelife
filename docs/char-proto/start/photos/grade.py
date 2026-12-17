# 창밖 사진: 원본 해상도 유지 + 애니 배경풍 보정(밝고 맑게, 그림자 들어 올림, 하이라이트 번짐 약간)
# 사용: python3 grade.py city-day sea-day ...  (원본 <이름>.jpg → <이름>-g.jpg)
import cv2, numpy as np, sys, os
D = os.path.dirname(os.path.abspath(__file__))
for k in sys.argv[1:]:
    im = cv2.imread(os.path.join(D, f'{k}.jpg')).astype(np.float32) / 255
    night = 'night' in k
    im = cv2.bilateralFilter(im, 5, .06, 3)               # 사진 잡티만 살짝 정리(윤곽은 유지)
    im = im ** (.9 if night else .8)                       # 그림자 들어 올림
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); hsv[..., 1] = np.clip(hsv[..., 1] * 1.15, 0, 1); im = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)
    hi = np.clip((im - .7) / .3, 0, 1); bloom = cv2.GaussianBlur(hi, (0, 0), 9); im = 1 - (1 - im) * (1 - .35 * bloom)   # 밝은 곳 번짐(스크린 합성)
    if not night: im = im * .92 + np.array([.07, .05, .04], np.float32)        # 창밖 공기감(옅은 하늘색 안개)
    cv2.imwrite(os.path.join(D, f'{k}-g.jpg'), np.clip(im * 255, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 84]); print(k)
