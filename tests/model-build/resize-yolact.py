"""Re-export fixed-size shape and anchor constants for YOLACT Edge; no weights are trained.
Run with onnx + numpy: python resize-yolact.py original.onnx output.onnx 320
"""
import sys, math
import numpy as np
import onnx
from onnx import numpy_helper
source, output, edge = sys.argv[1],sys.argv[2],int(sys.argv[3])
m=onnx.load(source); g=m.graph
old=[69,35,18,9,5]; sizes=[math.ceil(edge/s) for s in (8,16,32,64,128)]
old_count=sum(3*s*s for s in old);count=sum(3*s*s for s in sizes)
for dim in g.input[0].type.tensor_type.shape.dim[2:]:dim.dim_value=edge
changes={3*a*a:3*b*b for a,b in zip(old,sizes)}|{old_count:count}
for n in g.node:
 if n.op_type!='Constant':continue
 t=n.attribute[0].t; a=numpy_helper.to_array(t).copy()
 if n.output[0].startswith('onnx::Reshape') and a.size==3 and a[1] in changes:
  a[1]=changes[a[1]];t.CopyFrom(numpy_helper.from_array(a,name=t.name))
 if n.output[0].startswith('onnx::Resize') and a.size==4 and a[1]==256:
  idx=old.index(int(a[2]));a[2:]=sizes[idx];t.CopyFrom(numpy_helper.from_array(a,name=t.name))
for t in g.initializer:
 if t.name.startswith('onnx::Reshape'):
  a=numpy_helper.to_array(t).copy()
  if a.size==3 and a[1] in changes:
   a[1]=changes[a[1]];t.CopyFrom(numpy_helper.from_array(a,name=t.name))
 if t.name in ('onnx::Resize_569','onnx::Resize_586'):
  a=numpy_helper.to_array(t).copy();a[2:]=sizes[old.index(int(a[2]))];t.CopyFrom(numpy_helper.from_array(a,name=t.name))
 if t.name not in ('onnx::Mul_924','onnx::Mul_936','onnx::Add_926'):continue
 src=numpy_helper.to_array(t);out=[];offset=0
 for a,b in zip(old,sizes):
  if t.name=='onnx::Add_926':
   yy,xx=np.mgrid[0:b,0:b]; block=np.repeat(np.stack([(xx+.5)/b,(yy+.5)/b],axis=-1).reshape(-1,2),3,axis=0)
  else: block=np.tile(src[0,offset:offset+3,:]*550/edge,(b*b,1))
  out.append(block);offset+=3*a*a
 t.CopyFrom(numpy_helper.from_array(np.concatenate(out).astype(np.float32)[None],name=t.name))
for out in g.output:
 dims=out.type.tensor_type.shape.dim
 for d in dims:
  if d.dim_value==old_count:d.dim_value=count
  if out.name=='proto' and d.dim_value==138:d.dim_value=2*sizes[0]
del g.value_info[:]
onnx.checker.check_model(m);onnx.shape_inference.infer_shapes(m,strict_mode=True)
onnx.save(m,output)
