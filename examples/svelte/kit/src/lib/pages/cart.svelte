<script lang="ts">
  import { useUser } from '$lib/modules/User'
  import { CartView } from '$lib/modules/Cart'

  const user = useUser()
</script>

<CartView buyer={user.user.name} />
