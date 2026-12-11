<script lang="ts">
  import { useUser } from '@/modules/User'
  import { CartView } from '@/modules/Cart'

  const user = useUser()
</script>

<CartView buyer={user.user.name} />
