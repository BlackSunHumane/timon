
<!-- Generated file. Do not edit by hand. Run npm run gen:sdk. -->

# Type Alias: VoiceEngine

> **VoiceEngine** = `object`

`voice.engine`, permission `voice:engine`: listens, handles turns, speaks.

## Properties

### capabilities

> `readonly` **capabilities**: `object`

#### bargeIn

> `readonly` **bargeIn**: `boolean`

The person can cut the voice by speaking.

#### verbatim

> `readonly` **verbatim**: `boolean`

`answer` is read word for word; otherwise the service rephrases it.

***

### id

> `readonly` **id**: `string`

***

### label

> `readonly` **label**: `string`

***

### languages

> `readonly` **languages**: [`VoiceLanguages`](VoiceLanguages.md)

## Methods

### availability()

> **availability**(): `Promise`\<[`VoiceAvailability`](VoiceAvailability.md)\>

#### Returns

`Promise`\<[`VoiceAvailability`](VoiceAvailability.md)\>

***

### start()

> **start**(`options`): `Promise`\<[`VoiceEngineSession`](VoiceEngineSession.md)\>

#### Parameters

##### options

[`VoiceStartOptions`](VoiceStartOptions.md)

#### Returns

`Promise`\<[`VoiceEngineSession`](VoiceEngineSession.md)\>
