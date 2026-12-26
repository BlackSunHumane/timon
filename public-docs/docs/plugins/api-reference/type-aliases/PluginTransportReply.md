
<!-- Generated file. Do not edit by hand. Run npm run gen:sdk. -->

# Type Alias: PluginTransportReply

> **PluginTransportReply** = `object`

Integration contracts and facades, available from apiVersion 3.

## Properties

### attachments?

> `optional` **attachments?**: readonly `object`[]

API 39. After the text is complete, one separate send per file, with
empty text, its own key and a null checkpoint. The host reads the copy
shown by the agent. No path or source URL is supplied.

***

### checkpoint

> **checkpoint**: [`PluginJsonValue`](PluginJsonValue.md)

Persisted progress for transports that send multiple fragments.

***

### idempotencyKey

> **idempotencyKey**: `string`

***

### replyContext

> **replyContext**: [`PluginJsonValue`](PluginJsonValue.md)

***

### text

> **text**: `string`
