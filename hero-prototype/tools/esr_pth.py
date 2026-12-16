"""Read a PyTorch .pth state dict without PyTorch -> dict of numpy arrays."""
import zipfile, pickle, numpy as np, collections
def load(path):
    z = zipfile.ZipFile(path); root = [n for n in z.namelist() if n.endswith('data.pkl')][0][:-8]
    class St:  # storage stub
        def __init__(s, dt): s.dt = dt
    types = {'FloatStorage': np.float32, 'HalfStorage': np.float16, 'LongStorage': np.int64, 'DoubleStorage': np.float64}
    def rebuild(storage, offset, size, stride, *a):
        arr = storage[offset: offset + int(np.prod(size)) if size else offset + 1]
        return arr.reshape(size).copy()
    class U(pickle.Unpickler):
        def find_class(s, mod, name):
            if name == '_rebuild_tensor_v2': return rebuild
            if name in types: return St(types[name])
            if name == 'OrderedDict': return collections.OrderedDict
            return super().find_class(mod, name)
        def persistent_load(s, pid):
            _, st, key, _, n = pid
            return np.frombuffer(z.read(f'{root}data/{key}'), dtype=st.dt)
    return U(z.open(root + 'data.pkl')).load()
