# WSG-NCC runtime redistribution notice

AutoWSGR-GUI bundles the following WSG-NCC data and Python source.

- `LICENSE` - upstream MIT license
- `codebooks/cascade.npz` - SHA-256 `bb7ee9a8bee85a0234051cde0716346d6b05870f9e6474600974c6e3863ea40a`
- `gallery_meta.json` - SHA-256 `b44e387dd08bf0efd1f2772b24c4f0b193f1e471bc92f265e215b06d06811369`
- `python/cascade_ncc/` - Python runtime package `cascade-ncc` version `0.1.0`
- `python/SHA256SUMS` - complete SHA-256 manifest for the bundled Python runtime
- Python runtime tree digest - SHA-256 of `python/SHA256SUMS`: `b82027e0e883494fb01df6e1bd793101ed981f1642bbd0e230a554c22762aa3f`

The codebook and gallery metadata come from the
[WSG-NCC v2026.09.18 release](https://github.com/CV-souryu/WSG-NCC/releases/tag/v2026.09.18)
at commit `df8708dba83141310b77038325c6897e238257fb`. The release assets
`minicard.npz` and `minicard_meta.json` are stored as `codebooks/cascade.npz`
and `gallery_meta.json` respectively. Their contents are unchanged. Update
these two files together so the codebook keys match the gallery entries.

The bundled Python runtime matches upstream release tag `v2026.08.28` at commit
`1739742a4aba63321b4ae67f590e899ac7dbefcb`. The same Python files were
already present at commit `939e0dcf8c45df4892638acce1c7ff6f4cd07c55`.

The Python runtime and data are redistributed under the bundled MIT license. The
WSG-NCC author had also explicitly authorized the AutoWSGR-GUI maintainer to
redistribute these runtime files before the public license was added. The
maintainer holds that authorization evidence outside this public repository.

To verify the bundled Python runtime from this directory, check every entry in
`python/SHA256SUMS`. The resource contract also verifies the exact file set,
file sizes, and hashes, so added, removed, or changed runtime files fail closed.
