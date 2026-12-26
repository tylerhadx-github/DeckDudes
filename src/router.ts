import { createRouter, createWebHistory } from 'vue-router'
import HomePage from './pages/HomePage.vue'
import BuilderPage from './pages/BuilderPage.vue'
import PricingPage from './pages/PricingPage.vue'
import ProjectsPage from './pages/ProjectsPage.vue'
import JournalPage from './pages/JournalPage.vue'
import JournalPostPage from './pages/JournalPostPage.vue'
import EstimatePage from './pages/EstimatePage.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: HomePage },
    { path: '/builder', component: BuilderPage },
    { path: '/pricing', component: PricingPage },
    { path: '/projects', component: ProjectsPage },
    { path: '/journal', component: JournalPage },
    { path: '/journal/:slug', component: JournalPostPage },
    { path: '/estimate', component: EstimatePage },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})
