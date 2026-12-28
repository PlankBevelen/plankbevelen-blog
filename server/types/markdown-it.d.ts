declare module 'markdown-it' {
  interface Token {
    type: string
    nesting: number
    content: string
    children: Token[] | null
    attrGet(name: string): string | null
    attrSet(name: string, value: string): void
  }

  interface Renderer {
    rules: Record<string, RenderRule | undefined>
    renderToken(tokens: Token[], idx: number, options: unknown): string
    render(tokens: Token[], options: unknown, env: unknown): string
  }

  type RenderRule = (
    tokens: Token[],
    idx: number,
    options: unknown,
    env: unknown,
    self: Renderer
  ) => string

  interface MarkdownIt {
    utils: { unescapeAll(value: string): string }
    render(src: string): string
    parse(src: string, env: unknown): Token[]
    renderer: Renderer
    options: unknown
  }

  interface MarkdownItOptions {
    html?: boolean
    breaks?: boolean
    linkify?: boolean
  }

  interface MarkdownItConstructor {
    new (options?: MarkdownItOptions): MarkdownIt
  }

  const MarkdownIt: MarkdownItConstructor
  export default MarkdownIt
}
