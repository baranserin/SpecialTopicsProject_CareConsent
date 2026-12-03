# Example query outputs with source record versions

Rows are the labelled expectations of `fixtures/query-fixtures.json`, in result order. `ClinicalQueryServiceTest` checks them against Jena. Version ids are the deterministic fixture ids, not runtime ids.

## QF01 (T1, P01)

| Source record | versionId |
|---|---|
| P01/ms08 | `0xdf10edf9ff8b95ab89e81a0528f007d22933af4118891dea4f6a3af682c80b8e` |
| P01/ms05 | `0x4df60a40ccce78f06ef9271a5845ced190e6bedaf0796e07ffbf705817ca6b15` |
| P01/ms09 | `0x911fb1a205587fa2c036341256aad6a41135e842d9f7558c327b885df669776b` |
| P01/ms04 | `0xd48670f3190bb9e2089efd7c3c09d6bc712381fab2eeb214643155d065a2a5ca` |
| P01/ms02 | `0x081ae09ddd126717777a84eb1d952b6edd783e5452e95b2bd32a60c6ff47ad7a` |

## QF02 (T1, P01)

| Source record | versionId |
|---|---|
| P01/ms05 | `0x4df60a40ccce78f06ef9271a5845ced190e6bedaf0796e07ffbf705817ca6b15` |
| P01/ms04 | `0xd48670f3190bb9e2089efd7c3c09d6bc712381fab2eeb214643155d065a2a5ca` |

## QF03 (T1, P03)

No matching records.

## QF04 (T1, P01)

| Source record | versionId |
|---|---|
| P01/ms09 | `0x911fb1a205587fa2c036341256aad6a41135e842d9f7558c327b885df669776b` |
| P01/ms04 | `0xd48670f3190bb9e2089efd7c3c09d6bc712381fab2eeb214643155d065a2a5ca` |

## QF05 (T2, P01)

| Source record | versionId |
|---|---|
| P01/c01 | `0x898377b301b749eebcf96ae7b008a76ac0631adcca64fd89358e24cd3b36ba72` |
| P01/c02 | `0x8c8989d92bb450c72e936bbff339414f4610a6107c6fe68d74cf3e817008d875` |

## QF06 (T2, P03)

No matching records.

## QF07 (T3, P01)

| Source record | versionId |
|---|---|
| P01/a01 | `0x4c324a13f8ac4978515a42ae7abcff492acc69e578d26cce1b8124d6ba3da4bd` |

## QF08 (T3, P01)

No matching records.

## QF09 (T4, P01)

| Source record | versionId |
|---|---|
| P01/sym2 | `0x0d3c9981487d1ae81e20e00541c7315a914497b464c835ec671f63d116481f05` |
| P01/sym1 | `0x48893948b5fc448a7bf35ce987bf3ddb99ebd4a1a7cfee2bcc5ac281808d8084` |

## QF10 (T5, P01)

| Source record | versionId |
|---|---|
| P01/ex3 | `0x5e7f211bb8f6352ca617188c8164028b6c557479ec48f708737a63dcb4622896` |
| P01/ex2 | `0xa74bd798632864faca71469a0b7e6f32b1a3e10f696fbb18b7f94722e6229d43` |
| P01/ex1 | `0xc4c31781b0eb918cf2950667437d9a0ddd500c386eb7576b6c45ca6dbb29b995` |
