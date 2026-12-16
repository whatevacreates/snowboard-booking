"""Build ONNX graphs of Real-ESRGAN's two x4 networks from their .pth weights (no PyTorch)."""
import onnx, numpy as np, pth
from onnx import helper as h, TensorProto as T, numpy_helper as nh
def make(nodes, inits, name):
    g = h.make_graph(nodes, name, [h.make_tensor_value_info('x', T.FLOAT, [1, 3, 'h', 'w'])], [h.make_tensor_value_info('y', T.FLOAT, [1, 3, 'H', 'W'])], inits)
    m = h.make_model(g, opset_imports=[h.make_opsetid('', 13)]); m.ir_version = 8
    onnx.save(m, f'/home/claude/models/{name}.onnx'); print(name, len(nodes))
def compact():
    P = pth.load('/home/claude/models/realesr-general-x4v3.pth')['params']; N, I = [], []; cur = 'x'
    for i in range(67):
        w = P.get(f'body.{i}.weight')
        if w.ndim == 4:
            I += [nh.from_array(w, f'w{i}'), nh.from_array(P[f'body.{i}.bias'], f'b{i}')]
            N.append(h.make_node('Conv', [cur, f'w{i}', f'b{i}'], [f't{i}'], pads=[1, 1, 1, 1]))
        else:
            I.append(nh.from_array(w.reshape(-1, 1, 1), f'w{i}')); N.append(h.make_node('PRelu', [cur, f'w{i}'], [f't{i}']))
        cur = f't{i}'
    I.append(nh.from_array(np.array([1, 1, 4, 4], np.float32), 'sc')); I.append(nh.from_array(np.array([], np.float32), 'roi'))
    N += [h.make_node('DepthToSpace', [cur], ['ps'], blocksize=4, mode='CRD'), h.make_node('Resize', ['x', 'roi', 'sc'], ['base'], mode='nearest'), h.make_node('Add', ['ps', 'base'], ['y'])]
    make(N, I, 'esr-general')
def rrdb():
    P = pth.load('/home/claude/models/RealESRGAN_x4plus.pth')['params_ema']; N, I = [], []; c = [0]
    def conv(x, key, act=True):
        c[0] += 1; n = f'c{c[0]}'
        I.extend([nh.from_array(P[key + '.weight'], n + 'w'), nh.from_array(P[key + '.bias'], n + 'b')])
        N.append(h.make_node('Conv', [x, n + 'w', n + 'b'], [n], pads=[1, 1, 1, 1]))
        if act: N.append(h.make_node('LeakyRelu', [n], [n + 'a'], alpha=0.2)); return n + 'a'
        return n
    I.append(nh.from_array(np.array(0.2, np.float32), 'p2')); I.append(nh.from_array(np.array([1, 1, 2, 2], np.float32), 'sc')); I.append(nh.from_array(np.array([], np.float32), 'roi'))
    def res(x, y):
        c[0] += 1; n = f'r{c[0]}'; N.append(h.make_node('Mul', [y, 'p2'], [n + 'm'])); N.append(h.make_node('Add', [x, n + 'm'], [n])); return n
    def cat(xs):
        c[0] += 1; n = f'k{c[0]}'; N.append(h.make_node('Concat', xs, [n], axis=1)); return n
    f = conv('x', 'conv_first', False); x = f
    for b in range(23):
        x0 = x
        for r in (1, 2, 3):
            k = f'body.{b}.rdb{r}'; xs = [x]
            for j in (1, 2, 3, 4): xs.append(conv(cat(xs) if len(xs) > 1 else xs[0], f'{k}.conv{j}'))
            x = res(x, conv(cat(xs), f'{k}.conv5', False))
        x = res(x0, x)
    x = conv(x, 'conv_body', False); N.append(h.make_node('Add', [f, x], ['fb'])); x = 'fb'
    for u in ('conv_up1', 'conv_up2'):
        c[0] += 1; n = f'u{c[0]}'; N.append(h.make_node('Resize', [x, 'roi', 'sc'], [n], mode='nearest')); x = conv(n, u)
    x = conv(conv(x, 'conv_hr'), 'conv_last', False); N.append(h.make_node('Identity', [x], ['y']))
    make(N, I, 'esr-x4plus')
compact(); rrdb()
