
<!-- Generated file. Do not edit by hand. Run npm run gen:sdk. -->

# Type Alias: SpeechSession

> **SpeechSession** = `object`

## Methods

### interrupt()

> **interrupt**(): `void`

#### Returns

`void`

***

### speak()

> **speak**(`text`): `Promise`\<`"interrupted"` \| `"done"`\>

One sentence or more, spoken in order. Resolves when heard.

#### Parameters

##### text

`string`

#### Returns

`Promise`\<`"interrupted"` \| `"done"`\>

***

### stop()

> **stop**(): `void`

#### Returns

`void`
