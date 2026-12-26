
<!-- Generated file. Do not edit by hand. Run npm run gen:sdk. -->

# Type Alias: VoiceEngineSession

> **VoiceEngineSession** = `object`

## Methods

### interrupt()

> **interrupt**(): `void`

Silence now, listening goes on.

#### Returns

`void`

***

### say()

> **say**(`utterance`): `Promise`\<`"interrupted"` \| `"said"` \| `"dropped"`\>

Resolves when the voice took it: `said`, cut by the person, or dropped by the end of the call.

#### Parameters

##### utterance

[`VoiceUtterance`](VoiceUtterance.md)

#### Returns

`Promise`\<`"interrupted"` \| `"said"` \| `"dropped"`\>

***

### setHidden()?

> `optional` **setHidden**(`hidden`): `void`

The page left or came back to the screen.

#### Parameters

##### hidden

`boolean`

#### Returns

`void`

***

### stop()

> **stop**(): `void`

Hang up. Synchronous: closes the link before returning; no event follows.

#### Returns

`void`
