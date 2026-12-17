import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CardHeader from '@mui/material/CardHeader'
import List from '@mui/material/List'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { Container, Item } from '../Layout.tsx'
import { ItemActionButtons } from '../list/ItemActionButtons.tsx'
import { ListHeader } from '../list/ListHeader.tsx'
import { ListItem } from '../list/ListItem.tsx'
import { ListItemButton } from '../list/ListItemButton.tsx'
import { Chromatic } from '../test/Chromatic.ts'
import { Subtitle2 } from '../typo/index.tsx'
import { CornerActionsRows, listMeta, users } from './List.stories.shared.tsx'

const meta = { ...listMeta, title: 'style-guide/List' } satisfies Meta<typeof List>

export default meta
type Story = StoryObj<typeof meta>

const manyUsers = Array.from({ length: 20 }, (_, i) => ({
  email: `user${i + 1}@example.com`,
  id: i + 1,
  name: `User ${i + 1}`,
}))

export const All: Story = {
  render: () => {
    const handleEdit = (id: number) => {
      console.log('Edit user:', id)
    }

    const handleDelete = (id: number) => {
      console.log('Delete user:', id)
    }

    return (
      <Container sx={{ flexDirection: 'column' }}>
        {/* List with Header and Action Buttons */}
        <Item>
          <Card>
            <CardHeader title="List with Header and Action Buttons" />
            <CardContent>
              <List>
                <ListHeader>
                  <Container sx={{ alignItems: 'center' }}>
                    <Item size={3}>
                      <Subtitle2>Name</Subtitle2>
                    </Item>
                    <Item>
                      <Subtitle2>Email</Subtitle2>
                    </Item>
                    <ItemActionButtons buckets={2} />
                  </Container>
                </ListHeader>
                {users.map((user) => (
                  <ListItem key={user.id}>
                    <Container sx={{ alignItems: 'center' }}>
                      <Item size={3}>{user.name}</Item>
                      <Item>{user.email}</Item>
                      <ItemActionButtons
                        buckets={[
                          {
                            actions: [
                              {
                                onClick: () => handleEdit(user.id),
                                tooltip: 'Edit user',
                                type: 'edit',
                              },
                            ],
                          },
                          {
                            actions: [
                              {
                                color: 'error',
                                onClick: () => handleDelete(user.id),
                                tooltip: 'Delete user',
                                type: 'delete',
                              },
                            ],
                          },
                        ]}
                        name={String(user.id)}
                      />
                    </Container>
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Item>

        {/* List without Header */}
        <Item>
          <Card>
            <CardHeader title="List without Header" />
            <CardContent>
              <List>
                {users.map((user) => (
                  <ListItem key={user.id}>
                    <Container sx={{ alignItems: 'center' }}>
                      <Item size={3}>{user.name}</Item>
                      <Item>{user.email}</Item>
                    </Container>
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Item>

        {/* List with Header and ListItemButton */}
        <Item>
          <Card>
            <CardHeader title="List with Header and ListItemButton" />
            <CardContent>
              <List>
                <ListHeader>
                  <Container sx={{ alignItems: 'center' }}>
                    <Item size={3}>
                      <Subtitle2>Name</Subtitle2>
                    </Item>
                    <Item>
                      <Subtitle2>Email</Subtitle2>
                    </Item>
                  </Container>
                </ListHeader>
                {users.map((user) => (
                  <ListItemButton key={user.id}>
                    <Container sx={{ alignItems: 'center' }}>
                      <Item size={3}>{user.name}</Item>
                      <Item>{user.email}</Item>
                    </Container>
                  </ListItemButton>
                ))}
              </List>
            </CardContent>
          </Card>
        </Item>

        {/* List with Header, ListItemButton, and Action Buttons */}
        <Item>
          <Card>
            <CardHeader title="List with Header, ListItemButton, and Action Buttons" />
            <CardContent>
              <List>
                <ListHeader>
                  <Container sx={{ alignItems: 'center' }}>
                    <Item size={3}>
                      <Subtitle2>Name</Subtitle2>
                    </Item>
                    <Item>
                      <Subtitle2>Email</Subtitle2>
                    </Item>
                    <ItemActionButtons buckets={2} />
                  </Container>
                </ListHeader>
                {users.map((user) => (
                  <ListItemButton
                    key={user.id}
                    id={`row-${user.id}`}
                    onClick={() => console.log('Row clicked:', user.id)}
                  >
                    <Container sx={{ alignItems: 'center' }}>
                      <Item size={3}>{user.name}</Item>
                      <Item>{user.email}</Item>
                      <ItemActionButtons
                        buckets={[
                          {
                            actions: [
                              {
                                onClick: () => handleEdit(user.id),
                                tooltip: 'Edit user',
                                type: 'edit',
                              },
                            ],
                          },
                          {
                            actions: [
                              {
                                color: 'error',
                                onClick: () => handleDelete(user.id),
                                tooltip: 'Delete user',
                                type: 'delete',
                              },
                            ],
                          },
                        ]}
                        name={String(user.id)}
                      />
                    </Container>
                  </ListItemButton>
                ))}
              </List>
            </CardContent>
          </Card>
        </Item>
      </Container>
    )
  },
}

/** Hover over ListItemButton row shows its hover background */
export const ListItemButtonHover: Story = {
  parameters: {
    pseudo: { hover: ['#listitembutton-2'] },
  },
  render: () => (
    <Card>
      <CardHeader title="ListItemButton Hover State" />
      <CardContent>
        <List>
          {users.map((user) => (
            <ListItemButton
              key={user.id}
              id={`listitembutton-${user.id}`}
              onClick={() => console.log('Row clicked:', user.id)}
            >
              <Container sx={{ alignItems: 'center' }}>
                <Item size={3}>{user.name}</Item>
                <Item>{user.email}</Item>
                <ItemActionButtons
                  buckets={[
                    {
                      actions: [
                        {
                          onClick: () => console.log('Edit:', user.id),
                          tooltip: 'Edit user',
                          type: 'edit',
                        },
                      ],
                    },
                  ]}
                  name={String(user.id)}
                />
              </Container>
            </ListItemButton>
          ))}
        </List>
      </CardContent>
    </Card>
  ),
}

/** List inside a bounded scroll container */
export const ListInScrollContainer: Story = {
  render: () => (
    <Card>
      <CardHeader title="List in Scroll Container" />
      <CardContent sx={{ maxHeight: 300, overflow: 'auto' }}>
        <List>
          <ListHeader>
            <Container sx={{ alignItems: 'center' }}>
              <Item size={3}>
                <Subtitle2>Name</Subtitle2>
              </Item>
              <Item>
                <Subtitle2>Email</Subtitle2>
              </Item>
            </Container>
          </ListHeader>
          {manyUsers.map((user) => (
            <ListItem key={user.id}>
              <Container sx={{ alignItems: 'center' }}>
                <Item size={3}>{user.name}</Item>
                <Item>{user.email}</Item>
              </Container>
            </ListItem>
          ))}
        </List>
      </CardContent>
    </Card>
  ),
}

/**
 * `corner` clusters below their breakpoint: each sits on the card's first line, and a long label wraps before it rather
 * than running under it. The narrow leg is the point — at 1440 every row is the ordinary table. Pinned by
 * `CornerActionsDoNotOverlapRowContent` in the behavior file.
 */
export const CornerActions: Story = {
  parameters: Chromatic.multi,
  render: () => <CornerActionsRows />,
}
