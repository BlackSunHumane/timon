
<!-- Generated file. Do not edit by hand. Run npm run gen:sdk. -->

# Type Alias: VoiceOutput

> **VoiceOutput** = `object`

Where an engine puts its sound. Timon plays it, so it can cut it.

## Methods

### attach()

> **attach**(`stream`): () => `void`

A remote WebRTC track. Returns the way out.

#### Parameters

##### stream

`MediaStream`

#### Returns

() => `void`

***

### drained()

> **drained**(): `Promise`\<`void`\>

Resolves once everything queued was heard, or flushed.

#### Returns

`Promise`\<`void`\>

***

### flush()

> **flush**(): `void`

Drops what is queued and what is playing.

#### Returns

`void`

***

### play()

> **play**(`pcm`, `sampleRate`): `void`

Queues mono PCM after what is already queued.

#### Parameters

##### pcm

`Float32Array`

##### sampleRate

`number`

#### Returns

`void`
