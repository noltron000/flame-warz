# Routes Checklist
| Resource | Method | Route                                      | Purpose                     | Status       |
| -------- | ------ | ------------------------------------------ | --------------------------- | ------------ |
| General  | `GET`  | `/`                                        | Home                        | Implemented  |
| Pyro     | `GET`  | `/sign-up`                                 | Sign-up page                | Implemented  |
| Pyro     | `POST` | `/sign-up`                                 | Create Pyro                 | Implemented  |
| Pyro     | `GET`  | `/sign-in`                                 | Sign-in page                | Implemented  |
| Pyro     | `POST` | `/sign-in`                                 | Sign in                     | Implemented  |
| Pyro     | `POST` | `/sign-out`                                | Sign out                    | Implemented  |
| Pyro     | `GET`  | `/pyros`                                   | Pyro index                  | Implemented  |
| Pyro     | `GET`  | `/pyros/new`                               | Redirect                    | On Roadmap   |
| Pyro     | `GET`  | `/pyros/:id`                               | View Pyro                   | Implemented  |
| Pyro     | `GET`  | `/pyros/:id/edit`                          | Edit page                   | Implemented  |
| Pyro     | `POST` | `/pyros/:id/edit`                          | Update Pyro                 | Implemented  |
| Pyro     | `POST` | `/pyros/:id/delete`                        | Delete Pyro (owner only)    | Implemented  |
| Bonfire  | `GET`  | `/bonfires`                                | Bonfire index               | Implemented  |
| Bonfire  | `GET`  | `/bonfires/new`                            | New Bonfire page            | Implemented  |
| Bonfire  | `POST` | `/bonfires/new`                            | Create Bonfire              | Implemented  |
| Bonfire  | `GET`  | `/bonfires/:id`                            | View Bonfire and its Flames | Implemented  |
| Bonfire  | `GET`  | `/bonfires/:id/edit`                       | Edit page                   | Implemented  |
| Bonfire  | `POST` | `/bonfires/:id/edit`                       | Update Bonfire              | Implemented  |
| Bonfire  | `POST` | `/bonfires/:id/delete`                     | Delete Bonfire              | Out of Scope |
| Flame    | `GET`  | `/flames`                                  | Universal Flame index       | Implemented  |
| Flame    | `GET`  | `/flames/new`                              | New Flame page              | Implemented  |
| Flame    | `POST` | `/flames/new`                              | Create Flame                | Implemented  |
| Flame    | `GET`  | `/flames/:id`                              | View Flame and its Embers   | Implemented  |
| Flame    | `GET`  | `/flames/:id/edit`                         | Edit page                   | Implemented  |
| Flame    | `POST` | `/flames/:id/edit`                         | Update Flame                | Implemented  |
| Flame    | `POST` | `/flames/:id/delete`                       | Delete Flame                | Out of Scope |
| Flame    | `POST` | `/flames/:flameId/jeers`                   | Jeer a Flame                | Implemented  |
| Ember    | `POST` | `/flames/:flameId/embers`                  | Create Ember                | Implemented  |
| Ember    | `POST` | `/flames/:flameId/embers/:emberId/replies` | Reply to Ember              | Implemented  |
| Ember    | `POST` | `/flames/:flameId/embers/:emberId/edit`    | Update Ember                | Out of Scope |
| Ember    | `POST` | `/flames/:flameId/embers/:emberId/delete`  | Delete Ember                | Out of Scope |
| Ember    | `POST` | `/flames/:flameId/embers/:emberId/jeers`   | Jeer an Ember               | Implemented  |

## GET routes
| Resource | Route                | Access     |
| -------- | -------------------- | ---------- |
| General  | `/`                  | Public     |
| Pyro     | `/sign-up`           | Signed out |
| Pyro     | `/sign-in`           | Signed out |
| Pyro     | `/pyros`             | Public     |
| Pyro     | `/pyros/new`         | Redirect   |
| Pyro     | `/pyros/:id`         | Public     |
| Pyro     | `/pyros/:id/edit`    | Owner      |
| Bonfire  | `/bonfires`          | Public     |
| Bonfire  | `/bonfires/new`      | Signed in  |
| Bonfire  | `/bonfires/:id`      | Public     |
| Bonfire  | `/bonfires/:id/edit` | Owner      |
| Flame    | `/flames`            | Public     |
| Flame    | `/flames/new`        | Signed in  |
| Flame    | `/flames/:id`        | Public     |
| Flame    | `/flames/:id/edit`   | Owner      |
