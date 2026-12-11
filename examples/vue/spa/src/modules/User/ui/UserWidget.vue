<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useUserStore } from '../store/user'

const userStore = useUserStore()
</script>

<template>
  <RouterLink
    class="user-widget"
    to="/profile"
  >
    <div class="user-widget__avatar">
      <img
        :src="userStore.user.avatar"
        :alt="userStore.user.name"
      >
    </div>
    <span class="user-widget__name">{{ userStore.user.name }}</span>
  </RouterLink>
</template>

<style scoped lang="scss">
.user-widget {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  background: transparent;
  border: none;
  cursor: pointer;
  color: #333;
  transition: color 0.2s;

  &:hover {
    color: #666;
  }

  &__avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    overflow: hidden;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__name {
    font-weight: 500;
  }
}
</style>
