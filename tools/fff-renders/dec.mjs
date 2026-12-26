import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'fs';
import { dequantize } from '@gltf-transform/functions';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const name of process.argv.slice(2)) {
  const b64 = fs.readFileSync('/home/claude/efish-aquarium/models/' + name + '.txt', 'utf8');
  const doc = await io.readBinary(Buffer.from(b64, 'base64'));
  await doc.transform(dequantize());
  for (const ext of doc.getRoot().listExtensionsUsed()) if (ext.extensionName === 'EXT_meshopt_compression' || ext.extensionName === 'KHR_mesh_quantization') ext.dispose();
  fs.writeFileSync('/tmp/' + name + '.glb', await io.writeBinary(doc));
  console.log('ok', name);
}
