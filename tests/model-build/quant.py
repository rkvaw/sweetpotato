from pathlib import Path
import numpy as np
from PIL import Image,ImageEnhance,ImageOps
from onnxruntime.quantization import quantize_static,CalibrationDataReader,QuantFormat,QuantType
class Reader(CalibrationDataReader):
 def __init__(self):
  paths=list(Path('fixtures').glob('*'))+[Path('../site/ar-object/assets/sample.png')]; self.rows=[]
  for p in paths:
   image=Image.open(p).convert('RGB').resize((320,320));
   for b in (.75,1,1.24): self.rows.append({'input':np.array(ImageEnhance.Brightness(image).enhance(b),dtype=np.float32).transpose((2,0,1))[None]})
  self.i=iter(self.rows)
 def get_next(self):return next(self.i,None)
quantize_static('yolact320.onnx','quant320.onnx',Reader(),quant_format=QuantFormat.QOperator,activation_type=QuantType.QUInt8,weight_type=QuantType.QInt8,per_channel=True,op_types_to_quantize=['Conv'])
